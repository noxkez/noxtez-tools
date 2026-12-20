// Decorative artwork only: callers supply the accessible name or visible label.
export function NoxtezArtwork() {
  return (
    <>
      <svg className="noxtez-logo" viewBox="0 0 38 42" aria-hidden="true">
        <path
          d="M17 1Q19 0 21 1L36 9.5Q38 11 38 13V29Q38 31 36 32.5L21 41Q19 42 17 41L2 32.5Q0 31 0 29V13Q0 11 2 9.5Z"
          fill="currentColor"
        />
        <path
          d="M12 14L26 28"
          stroke="var(--canvas)"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M12 28L26 14"
          stroke="currentColor"
          strokeWidth="9.5"
          strokeLinecap="round"
        />
        <path
          d="M12 28L26 14"
          stroke="#4484ff"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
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
