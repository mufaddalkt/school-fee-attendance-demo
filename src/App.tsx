import { useMemo, useState } from 'react'
import { advancePaid, annualFee, attendancePct, checkAmount, CLASSES, className, nextReceiptNo, pendingDue, rupees, termBars, TERM_FEE, totalPaid, ymd } from './fees'
import type { Attendance, Payment, Student } from './fees'
import { seedAttendance, seedPayments, seedStudents } from './data'
import { useStored } from './store'

type Tab = 'dashboard' | 'fees' | 'attendance'
type State = { payments: Payment[]; att: Attendance }

const STUDENTS: Student[] = seedStudents()
const freshState = (): State => ({ payments: seedPayments(STUDENTS), att: seedAttendance(STUDENTS) })

function TermBar({ cls, paid, compact }: { cls: number; paid: number; compact?: boolean }) {
  const bars = termBars(TERM_FEE[cls], paid)
  return (
    <div className={'tb' + (compact ? ' tb-c' : '')} role="img" aria-label={bars.map((b) => `Term ${b.term}: ${rupees(b.paid)} of ${rupees(b.due)}`).join('. ')}>
      {bars.map((b) => (
        <div key={b.term} className="tb-seg" title={`Term ${b.term}: ${rupees(b.paid)} of ${rupees(b.due)}`}>
          <div className="tb-track"><div className={'tb-fill' + (b.fill >= 1 ? ' full' : '')} style={{ width: `${Math.round(b.fill * 100)}%` }} /></div>
          {!compact && <span>Term {b.term}<small>{rupees(b.paid)} / {rupees(b.due)}</small></span>}
        </div>
      ))}
    </div>
  )
}

function csvCell(v: string | number) {
  const s = String(v)
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

export default function App() {
  const [state, setState, resetState] = useStored<State>('fee-demo-v1', freshState)
  const [tab, setTab] = useState<Tab>('dashboard')
  const today = ymd(new Date())

  const rows = useMemo(() => STUDENTS.map((s) => {
    const paid = totalPaid(state.payments, s.id)
    return { s, paid, pending: pendingDue(s.cls, paid), advance: advancePaid(s.cls, paid) }
  }), [state.payments])

  return (
    <>
      <header className="top">
        <div>
          <h1>School Fee &amp; Attendance Tracker</h1>
          <p>Demo with made-up data. Everything you change stays in your browser only.</p>
        </div>
        <button className="ghost" onClick={() => { if (confirm('Reset all demo data back to the start?')) resetState() }}>Reset demo data</button>
      </header>
      <nav className="tabs" aria-label="Sections">
        {(['dashboard', 'fees', 'attendance'] as Tab[]).map((t) => (
          <button key={t} className={tab === t ? 'on' : ''} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>
        ))}
      </nav>
      <main>
        {tab === 'dashboard' && <Dashboard rows={rows} att={state.att} />}
        {tab === 'fees' && <Fees rows={rows} payments={state.payments} today={today} onPay={(p) => setState((st) => ({ ...st, payments: [...st.payments, p] }))} />}
        {tab === 'attendance' && <AttendanceTab att={state.att} today={today} onChange={(att) => setState((st) => ({ ...st, att }))} />}
      </main>
      <footer>Built by Mufaddal Mustansir. Open source under the MIT licence. Not connected to any real school.</footer>
    </>
  )
}

type Row = { s: Student; paid: number; pending: number; advance: number }

function Dashboard({ rows, att }: { rows: Row[]; att: Attendance }) {
  const collected = rows.reduce((a, r) => a + r.paid, 0)
  const pending = rows.reduce((a, r) => a + r.pending, 0)
  const days = Object.keys(att).sort()
  const last = days[days.length - 1]
  const marks = last ? Object.values(att[last]) : []
  const presentPct = marks.length ? Math.round((marks.filter((m) => m === 'P').length / marks.length) * 100) : null
  const top = [...rows].sort((a, b) => b.pending - a.pending).slice(0, 5).filter((r) => r.pending > 0)
  return (
    <>
      <section className="stats">
        <div><b>{rows.length}</b><span>Students</span></div>
        <div><b>{rupees(collected)}</b><span>Collected so far</span></div>
        <div><b className="warn">{rupees(pending)}</b><span>Still pending</span></div>
        <div><b>{presentPct === null ? '\u2013' : presentPct + '%'}</b><span>Present on {last ?? 'no day yet'}</span></div>
      </section>
      <section className="card">
        <h2>By class</h2>
        <table>
          <thead><tr><th>Class</th><th>Students</th><th>Collected</th><th>Pending</th><th>Fees collected</th></tr></thead>
          <tbody>{CLASSES.map((c) => {
            const rs = rows.filter((r) => r.s.cls === c)
            const col = rs.reduce((a, r) => a + r.paid, 0), pen = rs.reduce((a, r) => a + r.pending, 0)
            const pct = Math.min(100, Math.round((col / (annualFee(c) * rs.length)) * 100))
            return <tr key={c}><td>{className(c)}</td><td>{rs.length}</td><td>{rupees(col)}</td><td>{rupees(pen)}</td><td><div className="meter"><div style={{ width: pct + '%' }} /></div> {pct}%</td></tr>
          })}</tbody>
        </table>
      </section>
      <section className="card">
        <h2>Biggest dues to follow up</h2>
        {top.length === 0 ? <p className="muted">No dues. Everyone has paid.</p> : (
          <ol className="dues">{top.map((r) => <li key={r.s.id}><span>{r.s.name} <small>{className(r.s.cls)} &middot; {r.s.mobile}</small></span><b>{rupees(r.pending)}</b></li>)}</ol>
        )}
      </section>
    </>
  )
}

function Fees({ rows, payments, today, onPay }: { rows: Row[]; payments: Payment[]; today: string; onPay: (p: Payment) => void }) {
  const [cls, setCls] = useState(0)
  const [status, setStatus] = useState<'all' | 'pending' | 'cleared'>('all')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const shown = rows.filter((r) => (cls === 0 || r.s.cls === cls) && (status === 'all' || (status === 'pending' ? r.pending > 0 : r.pending === 0)) &&
    (q.trim() === '' || (r.s.name + ' ' + r.s.father + ' ' + r.s.mobile).toLowerCase().includes(q.trim().toLowerCase())))

  function exportCsv() {
    const lines = [['Name', 'Class', 'Father', 'Mobile', 'Yearly fee', 'Paid', 'Pending'].join(',')]
    for (const r of shown) lines.push([r.s.name, className(r.s.cls), r.s.father, r.s.mobile, annualFee(r.s.cls), r.paid, r.pending].map(csvCell).join(','))
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a'); a.href = url; a.download = 'fee-dues.csv'; a.click(); URL.revokeObjectURL(url)
  }

  return (
    <>
      <div className="filters">
        <label>Class <select value={cls} onChange={(e) => setCls(Number(e.target.value))}><option value={0}>All</option>{CLASSES.map((c) => <option key={c} value={c}>{className(c)}</option>)}</select></label>
        <label>Status <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="all">All</option><option value="pending">Has dues</option><option value="cleared">Cleared</option></select></label>
        <input type="search" placeholder="Search name, father, mobile" aria-label="Search students" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="ghost dark" onClick={exportCsv}>Export dues (CSV)</button>
      </div>
      <p className="note" role="status" aria-live="polite">{notice || 'Parents pay in any amount, so the bars fill in order from the total paid: Term 1 first, then Term 2, and so on.'}</p>
      <div className="scroll">
        <table className="fees">
          <thead><tr><th>Student</th><th>Class</th><th>Fee progress</th><th>Paid / yearly</th><th>Pending</th><th></th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <FeeRow key={r.s.id} r={r} isOpen={open === r.s.id} history={payments.filter((p) => p.studentId === r.s.id)} today={today}
                onToggle={() => setOpen(open === r.s.id ? null : r.s.id)}
                onSave={(amount, mode, date) => {
                  const p: Payment = { id: 'p' + Date.now(), studentId: r.s.id, amount, mode, date, receiptNo: nextReceiptNo(payments) }
                  onPay(p)
                  const left = Math.max(0, r.pending - amount)
                  setNotice(`Receipt #${p.receiptNo} saved: ${rupees(amount)} from ${r.s.name}. ${left === 0 ? 'Fee cleared.' : 'Pending now ' + rupees(left) + '.'}`)
                  setOpen(null)
                }} />
            ))}
            {shown.length === 0 && <tr><td colSpan={6} className="muted">No student matches these filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  )
}

function FeeRow({ r, isOpen, history, today, onToggle, onSave }: { r: Row; isOpen: boolean; history: Payment[]; today: string; onToggle: () => void; onSave: (amount: number, mode: Payment['mode'], date: string) => void }) {
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState<Payment['mode']>('Cash')
  const [date, setDate] = useState(today)
  const [err, setErr] = useState<string | null>(null)
  function submit(e: React.FormEvent) {
    e.preventDefault()
    const bad = checkAmount(amount)
    if (bad) { setErr(bad); return }
    if (!date || date > today) { setErr('Pick a date that is not in the future.'); return }
    onSave(Number(amount), mode, date); setAmount(''); setErr(null)
  }
  return (
    <>
      <tr>
        <td><b>{r.s.name}</b><small>{r.s.father}</small></td>
        <td>{className(r.s.cls)}</td>
        <td><TermBar cls={r.s.cls} paid={r.paid} /></td>
        <td>{rupees(Math.min(r.paid, annualFee(r.s.cls)))} / {rupees(annualFee(r.s.cls))}{r.advance > 0 && <small className="ok">+{rupees(r.advance)} in advance</small>}</td>
        <td className={r.pending > 0 ? 'warn' : 'ok'}>{r.pending > 0 ? rupees(r.pending) : 'Cleared'}</td>
        <td><button className="primary" aria-expanded={isOpen} onClick={onToggle}>{isOpen ? 'Close' : '+ Payment'}</button></td>
      </tr>
      {isOpen && (
        <tr className="panel"><td colSpan={6}>
          <form onSubmit={submit} noValidate>
            <label>Amount (&#8377;)<input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 1000" autoFocus /></label>
            <label>Mode<select value={mode} onChange={(e) => setMode(e.target.value as Payment['mode'])}><option>Cash</option><option>UPI</option><option>Card</option></select></label>
            <label>Date<input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} /></label>
            <button className="primary" type="submit">Save &amp; issue receipt</button>
            {err && <span className="err" role="alert">{err}</span>}
          </form>
          <h4>Payment history</h4>
          {history.length === 0 ? <p className="muted">No payments yet.</p> : (
            <ul className="hist">{[...history].sort((a, b) => b.receiptNo - a.receiptNo).map((p) => <li key={p.id}>Receipt #{p.receiptNo} &middot; {p.date} &middot; {p.mode} <b>{rupees(p.amount)}</b></li>)}</ul>
          )}
        </td></tr>
      )}
    </>
  )
}

function AttendanceTab({ att, today, onChange }: { att: Attendance; today: string; onChange: (a: Attendance) => void }) {
  const [date, setDate] = useState(today)
  const [cls, setCls] = useState(1)
  const list = STUDENTS.filter((s) => s.cls === cls)
  const day = att[date] ?? {}
  const present = list.filter((s) => day[s.id] === 'P').length
  const absent = list.filter((s) => day[s.id] === 'A').length
  const mark = (id: string, m: 'P' | 'A') => onChange({ ...att, [date]: { ...day, [id]: m } })
  return (
    <>
      <div className="filters">
        <label>Date <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
        <label>Class <select value={cls} onChange={(e) => setCls(Number(e.target.value))}>{CLASSES.map((c) => <option key={c} value={c}>{className(c)}</option>)}</select></label>
        <button className="ghost dark" onClick={() => onChange({ ...att, [date]: { ...day, ...Object.fromEntries(list.map((s) => [s.id, 'P' as const])) } })}>Mark all present</button>
      </div>
      <p className="note" role="status" aria-live="polite">{present} present, {absent} absent, {list.length - present - absent} not marked.</p>
      <div className="scroll">
        <table>
          <thead><tr><th>Roll</th><th>Student</th><th>Attendance so far</th><th>{date}</th></tr></thead>
          <tbody>{list.map((s) => {
            const pct = attendancePct(att, s.id)
            return (
              <tr key={s.id}>
                <td>{s.roll}</td><td>{s.name}</td>
                <td className={pct !== null && pct < 75 ? 'warn' : ''}>{pct === null ? '\u2013' : pct + '%'}</td>
                <td className="pa">
                  <button className={'p' + (day[s.id] === 'P' ? ' on' : '')} aria-pressed={day[s.id] === 'P'} aria-label={`Mark ${s.name} present`} onClick={() => mark(s.id, 'P')}>P</button>
                  <button className={'a' + (day[s.id] === 'A' ? ' on' : '')} aria-pressed={day[s.id] === 'A'} aria-label={`Mark ${s.name} absent`} onClick={() => mark(s.id, 'A')}>A</button>
                </td>
              </tr>
            )
          })}</tbody>
        </table>
      </div>
    </>
  )
}
