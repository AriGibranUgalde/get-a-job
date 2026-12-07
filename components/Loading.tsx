export function Loading({ label }: { label: string }) {
  return (
    <div role="status">
      {label && (
        <div className="loading">
          <span className="scan" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <p>{label}</p>
        </div>
      )}
    </div>
  );
}
