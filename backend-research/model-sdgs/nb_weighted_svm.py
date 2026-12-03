"""One-vs-rest linear SVM with training-only class-specific log-count ratios."""
import numpy as np
from sklearn.base import BaseEstimator, ClassifierMixin
from sklearn.svm import LinearSVC
from sklearn.utils.validation import check_is_fitted, check_X_y, check_array


class NBWeightedSVM(ClassifierMixin, BaseEstimator):
    def __init__(self, C=1.0, alpha=1.0, class_weight=None, random_state=42, max_iter=10000):
        self.C=C
        self.alpha=alpha
        self.class_weight=class_weight
        self.random_state=random_state
        self.max_iter=max_iter

    def fit(self, X, y):
        X,y=check_X_y(X,y,accept_sparse='csr')
        if self.alpha<=0: raise ValueError('alpha must be positive')
        if X.min()<0: raise ValueError('Nonnegative features required')
        self.classes_=np.unique(y)
        if len(self.classes_)<2: raise ValueError('At least two classes required')
        self.n_features_in_=X.shape[1]
        self.ratios_=[]
        self.estimators_=[]
        for cls in self.classes_:
            positive=y==cls
            p=np.asarray(X[positive].sum(axis=0)).ravel()+self.alpha
            q=np.asarray(X[~positive].sum(axis=0)).ravel()+self.alpha
            ratio=np.log((p/p.sum())/(q/q.sum()))
            weighted=X.multiply(ratio) if hasattr(X,'multiply') else X*ratio
            estimator=LinearSVC(C=self.C,class_weight=self.class_weight,
                                random_state=self.random_state,max_iter=self.max_iter).fit(weighted,positive)
            self.ratios_.append(ratio)
            self.estimators_.append(estimator)
        return self

    def decision_function(self, X):
        check_is_fitted(self,'estimators_')
        X=check_array(X,accept_sparse='csr')
        if X.shape[1]!=self.n_features_in_: raise ValueError('Feature count mismatch')
        return np.column_stack([clf.decision_function(X.multiply(r) if hasattr(X,'multiply') else X*r)
                                for r,clf in zip(self.ratios_,self.estimators_)])

    def predict(self,X):
        return self.classes_[self.decision_function(X).argmax(axis=1)]
