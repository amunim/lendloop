// The dashboard's skeleton: the same card, tiles and panels as the page, with grey bars for the data.
export default function DashboardLoading() {
  return (
    <div className="dash" aria-busy="true" aria-label="Loading">
      <section className="today">
        <div className="today__text"><i className="sk" style={{ width: 240 }} /><i className="sk" style={{ width: 340, height: 26 }} /><i className="sk" style={{ width: "80%" }} /></div>
      </section>
      <div className="tiles">
        {[0, 1, 2, 3].map((i) => (
          <div className="tile" key={i}>
            <i className="sk tile__ico" /><i className="sk tile__label" style={{ width: 96 }} />
            <i className="sk tile__n" style={{ width: 36, height: 28, margin: "6px 0 4px" }} /><i className="sk tile__sub" style={{ width: 120 }} />
          </div>
        ))}
      </div>
      <div className="dash__grid">
        {[0, 1, 2, 3].map((i) => (
          <section className="panel" key={i}>
            <header className="panel__head"><i className="sk" style={{ width: 120, height: 12 }} /></header>
            <ul className="rows">
              {["58%", "72%", "46%"].map((w) => (
                <li className="ask" key={w}><i className="sk av" /><span className="sk-stack"><i className="sk" style={{ width: 110 }} /><i className="sk" style={{ width: w }} /></span><i className="sk chip" /></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
