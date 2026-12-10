import './anchorArtwork.css';

export function AnchorArtwork({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={className}>
      <div className="anchor-visual">
        <span className="anchor-visual__orbit" />
        <span className="anchor-visual__orbit anchor-visual__orbit--middle" />
        <span className="anchor-visual__orbit anchor-visual__orbit--inner" />
        <span className="anchor-visual__core" />
        <span className="anchor-visual__point" />
      </div>
    </div>
  );
}
