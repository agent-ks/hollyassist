const Words = ({ text, from = 0 }: { text: string; from?: number }) =>
  text.split(" ").map((word, i) => (
    <span key={i}>{i > 0 && " "}<span className="word"><span style={{ animationDelay: `${(from + i) * 70}ms` }}>{word}</span></span></span>
  ));

/**
 * The words rise in, then the last part changes twice and comes back, and stops. It is only styles, so the heading is there
 * at once. Screen readers, search engines and people who prefer less motion get the one real sentence.
 */
export const Headline = () => (
  <h1 className="headline">
    <Words text="Enjoy the holiday." />{" "}
    <span className="skip-line"><Words text="Skip the" from={3} /></span>{" "}
    <span className="swap">
      <span className="first"><Words text="awkward money talk." from={5} /></span>
      <span className="second" aria-hidden="true">endless group chat.</span>
      <span className="third" aria-hidden="true">shared spreadsheet.</span>
    </span>
    <svg className="smile" viewBox="0 0 240 30" aria-hidden="true"><path d="M8 8c60 20 164 20 224 0" pathLength="1" /></svg>
  </h1>
);
