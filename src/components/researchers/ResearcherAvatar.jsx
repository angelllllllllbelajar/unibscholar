import React, { useState } from "react";
import { getResearcherPhotoUrl } from "../../utils/researcherPhoto";

export default function ResearcherAvatar({ researcher, name, className = "" }) {
  const photoUrl = getResearcherPhotoUrl(researcher);
  const [failedPhotoUrl, setFailedPhotoUrl] = useState(null);
  const showPhoto = photoUrl && failedPhotoUrl !== photoUrl;

  return (
    <span
      role="img"
      aria-label={showPhoto ? name : `Foto ${name} tidak tersedia`}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-200 text-slate-500 ${className}`}
    >
      {showPhoto ? (
        <img
          src={photoUrl}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailedPhotoUrl(photoUrl)}
        />
      ) : (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-1/2 w-1/2">
          <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.14 0-7.5 2.24-7.5 5v2h15v-2c0-2.76-3.36-5-7.5-5Z" />
        </svg>
      )}
    </span>
  );
}
