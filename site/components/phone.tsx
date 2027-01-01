/** A real screen from the app, with made-up details. The pictures are in public/site. */
export const Phone = ({ screen, alt, first }: { screen: string; alt: string; first?: boolean }) => (
  <div className="phone">
    <img src={`/site/${screen}.webp`} alt={alt} width={780} height={1600} loading={first ? "eager" : "lazy"} decoding="async" />
  </div>
);
