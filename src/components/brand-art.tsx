// Decorative artwork only: callers supply the accessible name or visible label.
export function NoxtezArtwork() {
  return (
    <>
      <svg className="noxtez-logo" viewBox="0 0 40 42" aria-hidden="true">
        <path d="M17 1Q20 -1 23 1L36 8Q39 10 39 14V28Q39 32 36 34L23 41Q20 42 17 41L4 34Q1 32 1 28V14Q1 10 4 8Z" fill="currentColor"/>
        <path d="M14 15L26 27M26 15L14 27" stroke="white" strokeWidth="3.5" strokeLinecap="round"/>
      </svg>
      <span aria-hidden="true">Noxtez</span>
    </>
  );
}

export function CoffeeLogo() {
  return (
    <img
      className="coffee-brand-logo"
      src="/buy-me-a-coffee.svg"
      width={17}
      height={24}
      alt=""
    />
  );
}
