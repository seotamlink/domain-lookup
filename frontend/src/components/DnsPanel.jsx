function DnsSection({ title, records, headers, rowFn, noRecordsText }) {
  const count = records ? records.length : 0;
  return (
    <div className="dns-section">
      <div className="dns-section-header">
        <h3>{title}</h3>
        <span className="dns-count">{count}</span>
      </div>
      {count === 0 ? (
        <p className="dns-empty"><span>—</span> {noRecordsText}</p>
      ) : (
        <table className="dns-table">
          <thead>
            <tr>{headers.map(h => <th key={h}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {records.map((r, i) => <tr key={i}>{rowFn(r)}</tr>)}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function DnsPanel({ data, t }) {
  const nr = t.noRecords;
  return (
    <>
      <DnsSection title={t.aRecords}     records={data.A}     headers={[t.address]}                  rowFn={r => <td>{r}</td>}                                    noRecordsText={nr} />
      <DnsSection title={t.aaaaRecords}  records={data.AAAA}  headers={[t.address]}                  rowFn={r => <td>{r}</td>}                                    noRecordsText={nr} />
      <DnsSection title={t.mxRecords}    records={data.MX}    headers={[t.priority, t.mailServer]}   rowFn={r => <><td>{r.priority}</td><td>{r.exchange}</td></>} noRecordsText={nr} />
      <DnsSection title={t.nsRecords}    records={data.NS}    headers={[t.nameserver]}               rowFn={r => <td>{r}</td>}                                    noRecordsText={nr} />
      <DnsSection title={t.txtRecords}   records={data.TXT}   headers={[t.value]}                    rowFn={r => <td>{r}</td>}                                    noRecordsText={nr} />
      <DnsSection title={t.cnameRecords} records={data.CNAME} headers={[t.canonicalName]}            rowFn={r => <td>{r}</td>}                                    noRecordsText={nr} />
    </>
  );
}
