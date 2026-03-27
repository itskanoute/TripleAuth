import './FormCard.css';

export default function FormCard(props) {
  const { title, subtitle, children, footer } = props;
  return (
    <div className="card">
      <div className="card-head">
        <h1>{title}</h1>
        {subtitle && <p className="card-sub">{subtitle}</p>}
      </div>
      <div className="card-body">{children}</div>
      {footer ? <div className="card-foot">{footer}</div> : null}
    </div>
  );
}
