import Icon from "../Icons";
import YraMarkdown from "./YraMarkdown";

const CHART_LABELS = {
  bar: "Graphique en barres",
  line: "Graphique en ligne",
  scatter: "Nuage de points",
  histogram: "Histogramme",
  boxplot: "Boîte à moustaches",
  pie: "Diagramme circulaire",
};

const AGGREGATION_LABELS = {
  sum: "Somme",
  avg: "Moyenne",
  count: "Nombre",
  min: "Minimum",
  max: "Maximum",
  none: "Aucune",
};

// A recommendation is configuration data, not a rendered chart.
export default function RecommendationCard({ recommendation, selected, onSelect }) {
  const { title, chart_type, x_axis, y_axis, aggregation, reason } = recommendation;

  return (
    <article className="yra-recommendation" data-selected={selected}>
      <div className="yra-recommendation-head">
        <span className="yra-chart-type">{CHART_LABELS[chart_type] ?? chart_type}</span>
        <strong>{title}</strong>
      </div>
      <dl className="yra-recommendation-details">
        <dt>Axe X</dt><dd>{x_axis || "Non applicable"}</dd>
        <dt>Axe Y</dt><dd>{y_axis || "Non applicable"}</dd>
        <dt>Agrégation</dt><dd>{AGGREGATION_LABELS[aggregation] ?? aggregation}</dd>
      </dl>
      <div className="yra-recommendation-reason">
        <strong>Pourquoi cette visualisation ?</strong>
        <YraMarkdown>{reason}</YraMarkdown>
      </div>
      <button type="button" className="btn btn--secondary btn--sm" aria-pressed={selected}
        aria-label={`Sélectionner : ${title}`} onClick={onSelect}>
        <Icon name={selected ? "check" : "plus"} size={15} />
        {selected ? "Sélectionnée" : "Sélectionner"}
      </button>
    </article>
  );
}
