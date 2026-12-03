"""Blend standardized class margins, not probabilities, from two text classifiers."""
import numpy as np
from sklearn.base import ClassifierMixin, BaseEstimator
from sklearn.svm import LinearSVC
from sklearn.utils.validation import check_is_fitted
from nb_weighted_svm import NBWeightedSVM


def normalized_margins(scores):
    scores=np.asarray(scores)
    if scores.ndim==1: scores=np.column_stack([-scores,scores])
    centered=scores-scores.mean(axis=1,keepdims=True)
    return centered/np.maximum(centered.std(axis=1,keepdims=True),1e-12)


class BlendedSVM(ClassifierMixin,BaseEstimator):
    def __init__(self,C=1.0,class_weight='balanced',random_state=42,max_iter=10000,nb_weight=.4,class_weight_power=None,nb_alpha=1.0):
        self.C=C
        self.class_weight=class_weight
        self.random_state=random_state
        self.max_iter=max_iter
        self.nb_weight=nb_weight
        self.class_weight_power=class_weight_power
        self.nb_alpha=nb_alpha

    def fit(self,X,y):
        if not 0<=self.nb_weight<=1: raise ValueError('nb_weight must be between 0 and 1')
        weight=self.class_weight
        if self.class_weight_power is not None:
            if not 0<=self.class_weight_power<=1: raise ValueError('class_weight_power must be between 0 and 1')
            if self.class_weight!='balanced': raise ValueError('Power requires balanced weighting')
            classes,counts=np.unique(y,return_counts=True)
            values=(len(y)/(len(classes)*counts))**self.class_weight_power
            values/=np.dot(counts,values)/len(y)
            weight={cls:float(value) for cls,value in zip(classes,values)}
        self.effective_class_weight_=weight
        self.linear_=LinearSVC(C=self.C,class_weight=weight,
                              random_state=self.random_state,max_iter=self.max_iter).fit(X,y)
        self.nb_=NBWeightedSVM(C=1,alpha=self.nb_alpha,class_weight=None,random_state=self.random_state,
                               max_iter=self.max_iter).fit(X,y)
        if not np.array_equal(self.linear_.classes_,self.nb_.classes_): raise ValueError('Class order mismatch')
        self.classes_=self.linear_.classes_
        self.n_features_in_=self.linear_.n_features_in_
        return self

    def decision_function(self,X):
        check_is_fitted(self,'classes_')
        a=normalized_margins(self.linear_.decision_function(X))
        b=normalized_margins(self.nb_.decision_function(X))
        return (1-self.nb_weight)*a+self.nb_weight*b

    def predict(self,X):
        return self.classes_[self.decision_function(X).argmax(axis=1)]
