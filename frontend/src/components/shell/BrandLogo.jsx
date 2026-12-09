// The Insyra logo, used as-is (never redrawn). Two presentations of the SAME asset:
//  - "full": the complete logo (wordmark + symbol), proportions preserved.
//  - "icon": the symbol only, for the collapsed rail. If you add a dedicated symbol file,
//    set LOGO_ICON to its path; otherwise the left part of the full logo is shown.
const LOGO_FULL = "/insyra-logo.png";
const LOGO_ICON = null; // e.g. "/insyra-icon.png"

export default function BrandLogo({ variant = "full", height = 28, alt = "Insyra", className = "" }) {
  if (variant === "icon") {
    return (
      <span className={`brand-icon ${className}`} style={{ width: height, height }}>
        <img src={LOGO_ICON || LOGO_FULL} alt={alt} className={LOGO_ICON ? "" : "is-cropped"} draggable="false" />
      </span>
    );
  }
  return <img src={LOGO_FULL} alt={alt} className={`brand-full ${className}`} style={{ height }} draggable="false" />;
}
