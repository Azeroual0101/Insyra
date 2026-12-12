"""Fast path for simple, explicit chart requests. Other requests use the BI agent."""
import re
import unicodedata

import pandas as pd


def normalize(text):
    return ''.join(c for c in unicodedata.normalize('NFKD', text.lower()) if not unicodedata.combining(c))


_PATTERNS = {
    'bar': r'\b(?:bar\s+chart|bar\s+graph|(?:graphique|diagramme|graphe)\s+(?:en|a)\s+barres?|graphe\s+en\s+bar|histogramme\s+en\s+barres)\b',
    'line': r'\b(?:line\s+chart|line\s+graph|(?:graphique|graphe|diagramme)\s+(?:en\s+ligne|lineaire|en\s+courbe)|courbe)\b',
    'pie': r'\b(?:pie\s+chart|camembert|diagramme\s+circulaire)\b',
    'scatter': r'\b(?:scatter(?:\s+(?:plot|chart))?|nuage\s+de\s+points)\b',
    'histogram': r'\b(?:histogramme|histogram)\b',
    'boxplot': r'\b(?:boxplot|box\s+plot|boite\s+a\s+moustaches)\b',
}


def chart_intent(question):
    q = normalize(question)
    # Advice, comparisons and complex requests stay with the tool-using LLM.
    if re.search(r'\b(?:recommand\w*|recommend\w*|recomend\w*|recomand\w*|suggest\w*|conseil\w*|pourquoi|why|comment|how|difference|expliqu\w*|explain|sans|without|pas de|ne .* pas|not|filtr\w*|filter\w*|top|limit\w*|entre|between|par mois|monthly|par an|yearly|par semaine|weekly|seulement|only)\b', q):
        return None
    if re.search(r'\b(?:quel|quels|quelle|quelles|which|what)\b', q):
        return None
    types = [kind for kind, pattern in _PATTERNS.items() if re.search(pattern, q)]
    if len(types) > 1:
        return None
    if types:
        return types[0]
    if re.search(r'\b(?:create|show|draw|plot|display|generate|give|donne|creer|cree|affiche|genere|illustr\w*)\b', q) and re.search(r'\b(?:chart|graph|graphique|graphe)\b', q):
        return 'bar'
    return None


def chart_parameters(question, df, chart_type):
    q = normalize(question)
    columns = list(df.columns)
    numeric = [c for c in columns if pd.api.types.is_numeric_dtype(df[c]) and not pd.api.types.is_bool_dtype(df[c])]
    # Explicit names, in textual order, with boundaries to avoid id/other_id confusion.
    mentions = []
    for col in columns:
        match = re.search(r'(?<!\w)' + re.escape(normalize(str(col))) + r'(?!\w)', q)
        if match:
            mentions.append((match.start(), col))
    named = [c for _, c in sorted(mentions)]
    # Unresolved semantic axes should be interpreted by the LLM, not guessed.
    if not named and re.search(r'\b(?:by|par|versus|vs|according to|selon|of|sur|for|pour)\b', q):
        if not re.search(r'\b(?:by|par|versus|vs|according to|selon)\b', q) and re.search(r'\b(?:dataset|data|donnees)\b', q):
            pass
        else:
            return None
    explicit = {}
    for axis in ('x', 'y'):
        match = re.search(r'\b(?:axe\s+|axis\s+)?' + axis + r'\s*[:=]\s*(?:(?:sum|somme|avg|mean|moyenne|min|max|count)\s*(?:de\s+|\(\s*)?)?`?([\w]+)', q)
        if match:
            col = next((c for c in columns if normalize(str(c)) == match[1]), None)
            if col is None:
                return None
            explicit[axis] = col
    aggs = [a for a, pat in [('sum', r'\b(?:sum|somme|total)\b'), ('avg', r'\b(?:avg|mean|average|moyenne)\b'), ('count', r'\b(?:count|nombre|frequence)\b'), ('min', r'\b(?:min|minimum)\b'), ('max', r'\b(?:max|maximum)\b')] if re.search(pat, q)]
    if len(aggs) > 1 or len(named) > 2:
        return None
    agg = aggs[0] if aggs else None
    if chart_type in ('histogram', 'boxplot'):
        if agg or len(named) > 1 or 'y' in explicit:
            return None
        x = explicit.get('x') or (named[0] if named else numeric[0] if numeric else None)
        return dict(chart_type=chart_type, x_column=x, y_column=None, aggregation='none') if x in numeric else None
    if chart_type == 'scatter':
        if agg or len(named) != 2:
            return None
        x = explicit.get('x') or (named[0] if named else numeric[0] if numeric else None)
        y = explicit.get('y') or (next((c for c in named if c != x), None) if named else next((c for c in numeric if c != x), None))
        return dict(chart_type=chart_type, x_column=x, y_column=y, aggregation='none') if x in numeric and y in numeric and x != y else None
    # For two named axes, prefer categorical/time X and numeric Y unless explicitly assigned.
    x = explicit.get('x')
    y = explicit.get('y')
    if x is None and len(named) == 2:
        x = next((c for c in named if c not in numeric and c != y), next((c for c in named if c != y), None))
    if x is None and named and y is None:
        if len(named) == 1 and named[0] in numeric and agg in ('sum','avg','min','max'):
            y = named[0]
        else:
            x = named[0]
    if y is None and len(named) == 2:
        y = next((c for c in named if c != x), None)
    # Generic bar: useful low-cardinality category frequencies, never an arbitrary ID.
    categories = [c for c in columns if c not in numeric and not re.search(r'(^id\b|^id_|_id$|date|time|timestamp)', normalize(str(c))) and 1 < df[c].nunique(dropna=True) <= 15]
    if x is None:
        if chart_type == 'line':
            x = next((c for c in columns if re.search(r'date|time|jour|month|mois|year|annee', normalize(str(c))) and c != y), None)
        else:
            x = next((c for c in categories if c != y), None)
    if x is None:
        return None
    if chart_type == 'line' and y is None:
        if len(numeric) == 1:
            y = numeric[0]
        else:
            return None
    if y is not None and (x == y or (agg != 'count' and y not in numeric)):
        return None
    if agg in ('sum','avg','min','max') and y is None:
        return None
    if agg is None:
        agg = 'count' if y is None else 'none' if chart_type == 'line' else 'sum' if chart_type == 'pie' else 'avg'
    return dict(chart_type=chart_type, x_column=x, y_column=y, aggregation=agg)


def french_question(question):
    return bool(re.search(r'\b(?:donne|moi|graphe|graphique|barres?|somme|evolution|illustre|cree|affiche|genere|courbe|diagramme|colonnes|donnees)\b', normalize(question)))
