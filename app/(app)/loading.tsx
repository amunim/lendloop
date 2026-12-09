// The list pages' skeleton (Incoming, Borrowed, Browse, Listings, Admin): the full-page table, in grey.
const W = ["62%", "48%", "70%", "55%", "66%", "44%", "58%", "51%"];
const COLS = "32px minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1fr) 120px 16px";

export default function Loading() {
  return (
    <div className="table" style={{ "--cols": COLS } as React.CSSProperties} aria-busy="true" aria-label="Loading">
      <div className="head"><i className="sk cat" /><div className="sk-stack"><i className="sk" style={{ width: 120, height: 14 }} /><i className="sk" style={{ width: 220 }} /></div></div>
      <div className="cols" />
      <ul className="rows">
        {W.map((w, i) => (
          <li key={i}><div className="row static">
            <i className="sk cat" /><span className="sk-stack"><i className="sk" style={{ width: "55%" }} /><i className="sk" style={{ width: w }} /></span>
            <i className="sk opt" style={{ width: "60%" }} /><i className="sk opt" style={{ width: "45%" }} /><i className="sk chip" /><i className="sk opt" style={{ width: 10 }} />
          </div></li>
        ))}
      </ul>
    </div>
  );
}
