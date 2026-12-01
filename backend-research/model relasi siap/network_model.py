"""Evidence-based collaboration graph. Python 3.10+, standard library only."""
from __future__ import annotations

import argparse
import csv
import heapq
import json
from collections import defaultdict, deque
from copy import deepcopy
from itertools import combinations
from functools import lru_cache
from pathlib import Path

VERSION = "1.0"
TABLES = {
    "institutions": ("institution_id", "name"),
    "authors": ("author_id", "name", "sinta_id", "faculty", "department"),
    "works": ("work_id", "title", "year", "kind", "doi", "source", "source_record_id", "topics", "sdgs"),
    "authorships": ("work_id", "author_id"),
    "affiliations": ("work_id", "author_id", "institution_id"),
}


class ValidationError(ValueError):
    pass


def load_csv(folder):
    """Canonical CSV only: no guessing identity or splitting ambiguous CREATOR cells."""
    tables = {}
    for name, columns in TABLES.items():
        with (Path(folder) / f"{name}.csv").open(encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            if not set(columns).issubset(reader.fieldnames or []):
                raise ValidationError(f"{name}.csv requires columns: {', '.join(columns)}")
            tables[name] = list(reader)
    return tables


def _text(value):
    return "" if value is None else str(value).strip()


def _tags(value):
    values = value if isinstance(value, list) else _text(value).split("|")
    return sorted({_text(v) for v in values if _text(v)})


def _doi(value):
    value = _text(value).lower()
    for prefix in ("https://doi.org/", "http://doi.org/", "https://dx.doi.org/", "doi:"):
        if value.startswith(prefix):
            value = value[len(prefix):].strip()
    return value


class CollaborationModel:
    """Author--work projection with explicit, work-specific affiliations.

    A single work contributes once per unordered pair. Unknown identities are
    not merged by name. Canonical work IDs must already resolve duplicates.
    """

    def __init__(self, tables, *, dataset_label="User dataset", is_demo=False, metadata=None):
        self.tables = deepcopy(tables)
        self.label = dataset_label
        self.is_demo = bool(is_demo)
        self.metadata = deepcopy(metadata or {})
        self.authors, self.institutions, self.works = {}, {}, {}
        self.members = defaultdict(set)
        self.affiliations = defaultdict(set)
        self.warnings = []
        self._validate()
        if any(a.get("identity_status") == "unverified_author_label" for a in self.authors.values()):
            self.metadata.update(provisional=True, accuracy_status="not_evaluated", accuracy=None)
            self.metadata.setdefault("sample_rows", len(self.works))
            self.metadata.setdefault("notice", "Identitas penulis belum diverifikasi. Relasi masih sementara; akurasi belum diukur.")

    def _validate(self):
        if not isinstance(self.tables, dict) or any(not isinstance(self.tables.get(t), list) for t in TABLES):
            raise ValidationError("Input must contain all five tables as arrays")
        if any(not isinstance(row, dict) for rows in self.tables.values() for row in rows):
            raise ValidationError("Each table row must be an object")
        for table, target, key in (("authors", self.authors, "author_id"),
                                   ("institutions", self.institutions, "institution_id"),
                                   ("works", self.works, "work_id")):
            for row in self.tables.get(table, []):
                r = {k: _text(v) for k, v in row.items()}
                identity = r.get(key)
                if not identity or identity in target:
                    raise ValidationError(f"Empty or duplicate {key}: {identity!r}")
                if not r.get("title" if table == "works" else "name"):
                    raise ValidationError(f"Missing display name/title in {table}: {identity}")
                if table == "works":
                    status = r.get("collaboration_status") or "unverified"
                    if status not in {"unverified", "verified", "excluded"}:
                        raise ValidationError(f"Invalid collaboration_status: {identity}")
                    evidence = row.get("authorship_evidence")
                    if status == "verified" and (not isinstance(evidence, str) or not evidence.strip()):
                        raise ValidationError(f"Verified work requires authorship_evidence: {identity}")
                    r["collaboration_status"] = status
                    year = r.get("year", "")
                    if year and (not year.isdigit() or not 1000 <= int(year) <= 9999):
                        raise ValidationError(f"Invalid year: {identity}: {year}")
                    r["year"] = int(year) if year else None
                    if r.get("kind") not in {"publication", "research", "service"}:
                        raise ValidationError(f"Invalid kind for {identity}")
                    r["doi"] = _doi(r.get("doi"))
                    r["topics"] = _tags(row.get("topics"))
                    r["sdgs"] = _tags(row.get("sdgs"))
                    if any(x not in {str(n) for n in range(1, 18)} for x in r["sdgs"]):
                        raise ValidationError(f"SDGs must be numbers 1..17: {identity}")
                target[identity] = r

        # Refuse double-counting clear duplicates; resolution belongs in the DE pipeline.
        dois, records, sinta = {}, {}, {}
        for aid, a in self.authors.items():
            sid = a.get("sinta_id", "")
            if sid and sid in sinta:
                raise ValidationError(f"Repeated SINTA ID {sid}; resolve author identity first")
            if sid:
                sinta[sid] = aid
        for wid, w in self.works.items():
            if w["doi"]:
                if w["doi"] in dois:
                    raise ValidationError(f"Duplicate DOI: {wid}, {dois[w['doi']]}; merge works first")
                dois[w["doi"]] = wid
            if w.get("source") and w.get("source_record_id"):
                key = (w["source"].casefold(), w["source_record_id"])
                if key in records:
                    raise ValidationError(f"Duplicate source record: {wid}, {records[key]}")
                records[key] = wid

        seen = set()
        for row in self.tables.get("authorships", []):
            wid, aid = _text(row.get("work_id")), _text(row.get("author_id"))
            if wid not in self.works or aid not in self.authors:
                raise ValidationError(f"Invalid authorship reference: {wid}, {aid}")
            if (wid, aid) in seen:
                self.warnings.append(f"Ignored duplicate authorship: {wid}/{aid}")
            self.members[wid].add(aid)
            seen.add((wid, aid))
        for aid, author in self.authors.items():
            if author.get("identity_scope") == "work_only":
                origin = author.get("source_work_id")
                if origin not in self.works or author.get("identity_status") != "unverified_author_label":
                    raise ValidationError("Work-only identity needs an existing source work and unverified status")
                if any(wid != origin for wid, member in seen if member == aid):
                    raise ValidationError("Work-only identity cannot be reused across works")
        for row in self.tables.get("affiliations", []):
            wid, aid, iid = (_text(row.get(k)) for k in ("work_id", "author_id", "institution_id"))
            if (wid, aid) not in seen or iid not in self.institutions:
                raise ValidationError(f"Invalid affiliation reference: {wid}, {aid}, {iid}")
            self.affiliations[(wid, aid)].add(iid)
        missing = sum(not self.affiliations[pair] for pair in seen)
        solo = sum(len(self.members[wid]) < 2 for wid in self.works)
        unknown_year = sum(w["year"] is None for w in self.works.values())
        if missing:
            self.warnings.append(f"{missing} authorships have unknown affiliations; institution network is partial")
        if solo:
            self.warnings.append(f"{solo} works have fewer than two known authors; no collaboration inferred")
        if unknown_year:
            self.warnings.append(f"{unknown_year} works have unknown year; excluded when year filters are active")

    def save(self, path):
        Path(path).write_text(json.dumps({"schema_version": VERSION, "dataset_label": self.label,
                                        "is_demo": self.is_demo, "tables": self.tables,
                                        "metadata": self.metadata},
                                       ensure_ascii=False, indent=2), encoding="utf-8")

    @classmethod
    def load(cls, path):
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        if data.get("schema_version") != VERSION:
            raise ValidationError("Unsupported schema_version")
        return cls(data["tables"], dataset_label=data["dataset_label"], is_demo=data["is_demo"],
                   metadata=data.get("metadata"))

    def catalog(self):
        return deepcopy({"dataset_label": self.label, "is_demo": self.is_demo,
                "metadata": self.metadata,
                "authors": list(self.authors.values()), "institutions": list(self.institutions.values()),
                "years": sorted({w["year"] for w in self.works.values() if w["year"] is not None}),
                "topics": sorted({t for w in self.works.values() for t in w["topics"]}),
                "sdgs": sorted({s for w in self.works.values() for s in w["sdgs"]}, key=int),
                "warnings": self.warnings})

    def eligible_work_ids(self, evidence_scope="candidate"):
        """Excluded records never contribute; strict scope needs byline and resolved people."""
        if evidence_scope not in {"candidate", "verified"}:
            raise ValidationError("evidence_scope must be candidate or verified")
        return {wid for wid, work in self.works.items()
                if work["collaboration_status"] != "excluded"
                and (evidence_scope == "candidate" or (
                    work["collaboration_status"] == "verified" and bool(self.members[wid])
                    and all(self.authors[a].get("identity_status") == "verified" for a in self.members[wid])))}

    def graph(self, *, level="author", year_from=None, year_to=None, kind=None,
              topic=None, sdg=None, min_weight=1, evidence_scope="candidate"):
        # Return a fresh copy so callers cannot corrupt cached projections.
        result = deepcopy(self._cached_graph(level=level, year_from=year_from, year_to=year_to,
                          kind=kind, topic=topic, sdg=sdg, min_weight=min_weight, evidence_scope=evidence_scope))
        result["metadata"] = deepcopy(self.metadata)
        return result

    @lru_cache(maxsize=8, typed=True)
    def _cached_graph(self, *, level="author", year_from=None, year_to=None, kind=None,
                      topic=None, sdg=None, min_weight=1, evidence_scope="candidate"):
        if level not in {"author", "institution"}:
            raise ValidationError("level must be author or institution")
        if isinstance(min_weight, bool) or not isinstance(min_weight, int) or min_weight < 1:
            raise ValidationError("min_weight must be a positive integer")
        for year in (year_from, year_to):
            if year is not None and (isinstance(year, bool) or not isinstance(year, int) or not 1000 <= year <= 9999):
                raise ValidationError("Year must be an integer between 1000 and 9999")
        if year_from is not None and year_to is not None and year_from > year_to:
            raise ValidationError("year_from must not exceed year_to")
        if kind is not None and kind not in {"publication", "research", "service"}:
            raise ValidationError("Unknown work kind")
        if sdg is not None and str(sdg) not in {str(n) for n in range(1, 18)}:
            raise ValidationError("SDG must be 1..17")
        catalog = self.authors if level == "author" else self.institutions
        node_works, pairs = defaultdict(set), defaultdict(set)
        eligible = self.eligible_work_ids(evidence_scope)
        for wid, w in sorted(self.works.items()):
            if wid not in eligible:
                continue
            year = w["year"]
            if year_from is not None and (year is None or year < year_from):
                continue
            if year_to is not None and (year is None or year > year_to):
                continue
            if kind and w["kind"] != kind or topic and topic not in w["topics"] or sdg and str(sdg) not in w["sdgs"]:
                continue
            members = sorted(self.members[wid])
            if level == "author":
                nodes = set(members)
                edges = set(combinations(members, 2))
            else:
                nodes = set().union(*(self.affiliations[(wid, a)] for a in members)) if members else set()
                # Dual affiliation of ONE author is not evidence of collaboration.
                edges = {tuple(sorted((i, j))) for a, b in combinations(members, 2)
                         for i in self.affiliations[(wid, a)] for j in self.affiliations[(wid, b)] if i != j}
            for n in nodes:
                node_works[n].add(wid)
            for pair in edges:
                pairs[pair].add(wid)
        # Include catalog isolates, including a focal author with no eligible works.
        nodes = [{"id": key, "label": value["name"], "type": level,
                  "faculty": value.get("faculty", ""), "department": value.get("department", ""),
                         "identity_status": value.get("identity_status", "unspecified"),
                         "identity_scope": value.get("identity_scope", "unspecified"),
                         "source_work_id": value.get("source_work_id", ""),
                  "work_count": len(node_works[key])} for key, value in sorted(catalog.items())]
        edges = [{"source": a, "target": b, "weight": len(wids), "distance": 1 / len(wids),
                  "work_ids": sorted(wids)} for (a, b), wids in sorted(pairs.items()) if len(wids) >= min_weight]
        adj = self._adj(nodes, edges)
        components = {}
        for nid in sorted(adj):
            if nid in components:
                continue
            root = nid
            queue = [nid]
            components[nid] = root
            while queue:
                for neighbor in adj[queue.pop()]:
                    if neighbor not in components:
                        components[neighbor] = root
                        queue.append(neighbor)
        denom = max(1, len(nodes) - 1)
        for n in nodes:
            n.update(degree=len(adj[n["id"]]), strength=sum(e["weight"] for e in adj[n["id"]].values()),
                     degree_centrality=len(adj[n["id"]]) / denom, component=components[n["id"]])
        return {"schema_version": VERSION, "dataset_label": self.label, "is_demo": self.is_demo,
                "metadata": self.metadata,
                "level": level, "nodes": nodes, "edges": edges, "warnings": self.warnings,
                "eligibility": {"scope": evidence_scope, "eligible_works_before_filters": len(eligible),
                                "excluded_or_unverified_works": len(self.works) - len(eligible),
                                "total_works": len(self.works)},
                "filters": {"year_from": year_from, "year_to": year_to, "kind": kind,
                            "topic": topic, "sdg": sdg, "min_weight": min_weight, "evidence_scope": evidence_scope},
                "stats": {"nodes": len(nodes), "edges": len(edges),
                          "components": len(set(components.values())),
                          "isolates": sum(not adj[n] for n in adj),
                          "density": 2 * len(edges) / (len(nodes) * denom) if nodes else 0}}

    @staticmethod
    def _adj(nodes, edges):
        adj = {n["id"]: {} for n in nodes}
        for e in edges:
            adj[e["source"]][e["target"]] = e
            adj[e["target"]][e["source"]] = e
        return adj

    def network(self, focal_id, *, depth=1, max_nodes=100, **filters):
        if isinstance(depth, bool) or not isinstance(depth, int) or not 1 <= depth <= 3:
            raise ValidationError("depth must be 1..3")
        if isinstance(max_nodes, bool) or not isinstance(max_nodes, int) or not 1 <= max_nodes <= 500:
            raise ValidationError("max_nodes must be 1..500")
        graph = self.graph(**filters)
        adj = self._adj(graph["nodes"], graph["edges"])
        if focal_id not in adj:
            raise KeyError(f"Unknown focal ID: {focal_id}")
        hop, queue = {focal_id: 0}, deque([focal_id])
        while queue:
            node = queue.popleft()
            if hop[node] == depth:
                continue
            for n in sorted(adj[node]):
                if n not in hop:
                    hop[n] = hop[node] + 1
                    queue.append(n)
        # Breadth-first ranking keeps every displayed node connected to the focus.
        selected, frontier = {focal_id}, [focal_id]
        for _ in range(depth):
            candidates = set().union(*(set(adj[n]) for n in frontier)) - selected if frontier else set()
            ranked = sorted(candidates, key=lambda n: (-max(adj[n][p]["weight"] for p in selected if p in adj[n]), n))
            frontier = ranked[:max(0, max_nodes - len(selected))]
            selected.update(frontier)
        graph["nodes"] = [dict(n, is_focal=n["id"] == focal_id, hop=hop[n["id"]])
                          for n in graph["nodes"] if n["id"] in selected]
        graph["edges"] = [dict(e, is_focal=focal_id in (e["source"], e["target"]))
                          for e in graph["edges"] if e["source"] in selected and e["target"] in selected]
        graph.update(focal_id=focal_id, depth=depth, truncated=len(selected) < len(hop),
                     eligible_nodes=len(hop), displayed_nodes=len(selected), displayed_edges=len(graph["edges"]))
        return graph

    def shortest_path(self, source, target, *, metric="hops", **filters):
        if metric not in {"hops", "strength"}:
            raise ValidationError("metric must be hops or strength")
        graph = self.graph(**filters)
        adj = self._adj(graph["nodes"], graph["edges"])
        if source not in adj or target not in adj:
            raise KeyError("Unknown source or target")
        dist, previous, heap = {source: 0.0}, {}, [(0.0, source)]
        while heap:
            cost, node = heapq.heappop(heap)
            if cost != dist[node]:
                continue
            if node == target:
                break
            for neighbor, edge in sorted(adj[node].items()):
                new = cost + (1 if metric == "hops" else edge["distance"])
                if new < dist.get(neighbor, float("inf")):
                    dist[neighbor], previous[neighbor] = new, node
                    heapq.heappush(heap, (new, neighbor))
        if target not in dist:
            return {"found": False, "path": [], "hops": None, "cost": None, "metric": metric,
                    "metadata": graph["metadata"], "eligibility": graph["eligibility"], "filters": graph["filters"]}
        path = [target]
        while path[-1] != source:
            path.append(previous[path[-1]])
        path.reverse()
        return {"found": True, "path": path, "hops": len(path) - 1, "cost": dist[target],
                "metadata": graph["metadata"], "eligibility": graph["eligibility"], "filters": graph["filters"],
                "metric": metric, "edges": [adj[a][b] for a, b in zip(path, path[1:])]}

    def evidence(self, source, target, **filters):
        graph = self.graph(**filters)
        ids = {n["id"] for n in graph["nodes"]}
        if source not in ids or target not in ids:
            raise KeyError("Unknown source or target")
        edge = next((e for e in graph["edges"] if {e["source"], e["target"]} == {source, target}), None)
        return {"source": source, "target": target, "weight": edge["weight"] if edge else 0,
                "metadata": graph["metadata"], "eligibility": graph["eligibility"], "filters": graph["filters"],
                "works": deepcopy([self.works[w] for w in edge["work_ids"]]) if edge else []}


def main():
    p = argparse.ArgumentParser(description="Build an evidence-based UNIB collaboration model")
    p.add_argument("--input", required=True, help="Folder containing the five canonical CSV tables")
    p.add_argument("--output", default="artifacts/model.json")
    p.add_argument("--label", default="UNIB - data pengguna")
    args = p.parse_args()
    model = CollaborationModel(load_csv(args.input), dataset_label=args.label)
    Path(args.output).parent.mkdir(parents=True, exist_ok=True)
    model.save(args.output)
    print(json.dumps({"output": args.output, "stats": model.graph()["stats"], "warnings": model.warnings}, indent=2))


if __name__ == "__main__":
    main()
