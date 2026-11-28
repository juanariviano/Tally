import { ArrowDownLeftIcon, ArrowRightIcon, CheckIcon, ReceiptTextIcon, ScanLineIcon, UsersRoundIcon } from "lucide-react";
import { computeBalances, formatRupiah, settleBalances } from "@tally/core";
import { Reveal } from "./reveal";
import { MemberAvatar } from "@/components/members/member-avatar";
import { calculateLunchReceipt, people, sharedDish } from "./receipt-example";

const payer = people[0]!;
const receipt = calculateLunchReceipt(people, sharedDish.price, true, true);
const transfers = settleBalances(
  computeBalances([{ payers: [{ memberId: payer.id, amount: receipt.total }], splits: receipt.shares }]),
  people.map((person) => person.id),
);
const steps = [
  { icon: ScanLineIcon, title: "Catat siapa yang bayar.", body: "Foto struk atau ketik “Bensin 150rb”. Satu pengeluaran juga bisa dibayar beberapa orang." },
  { icon: UsersRoundIcon, title: "Bagi sesuai pesanan.", body: "Bagi rata, per item, atau pakai nominal sendiri. Pajak, biaya layanan, dan diskon ikut dihitung." },
  { icon: ArrowDownLeftIcon, title: "Selesaikan transfer.", body: "Tally menyederhanakan daftar transfer. Penerima mengonfirmasi begitu uangnya masuk." },
];

export function ExpenseStory() {
  return (
    <section id="cara-kerja" className="expense-story" aria-labelledby="cara-kerja-judul">
      <div className="wrap">
        <header className="story-heading">
          <h2 id="cara-kerja-judul">Dari struk ke <em>lunas.</em></h2>
          <p>Tiga langkah untuk membereskan satu tagihan.</p>
        </header>
        <ol className="story-track">
          {steps.map(({ title, body, icon: Icon }, index) => (
            <Reveal as="li" key={title} className="story-step">
              <span className="story-step-icon"><Icon size={22} aria-hidden /></span>
              <h3>{title}</h3>
              <p>{body}</p>
              <StoryPanel step={index} />
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

function StoryPanel({ step }: { step: number }) {
  if (step === 0) {
    return (
      <div className="story-panel">
        <div className="story-panel-bar"><ReceiptTextIcon size={20} aria-hidden /> Pengeluaran baru</div>
        <div className="story-panel-body">
          <p className="story-panel-caption">Nama pengeluaran</p>
          <p className="story-faux-input">Makan siang <span>{formatRupiah(receipt.total)}</span></p>
          <p className="story-panel-caption">Dibayar oleh</p>
          <p className="story-person"><MemberAvatar size="sm" member={{ displayName: payer.name, order: payer.order }} /> {payer.name}</p>
        </div>
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="story-panel">
        <div className="story-panel-bar"><UsersRoundIcon size={20} aria-hidden /> Bagian tiap orang</div>
        <ul className="story-panel-body divide-y divide-rule">
          {receipt.shares.map(({ memberId, amount }, index) => {
            const person = people[index]!;
            return (
              <li className="story-panel-row" key={memberId}>
                <span className="story-person"><MemberAvatar size="sm" member={{ displayName: person.name, order: person.order }} /> {person.name}</span>
                <strong>{formatRupiah(amount)}</strong>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div className="story-panel">
      <div className="story-panel-bar"><ArrowDownLeftIcon size={20} aria-hidden /> {transfers.length} transfer untuk lunas</div>
      <ul className="story-panel-body divide-y divide-rule">
        {transfers.map(({ fromMember, toMember, amount }) => (
          <li key={fromMember} className="story-panel-row">
            <span className="story-person">{people.find((person) => person.id === fromMember)?.name} <ArrowRightIcon size={14} aria-hidden /> {people.find((person) => person.id === toMember)?.name}</span>
            <strong>{formatRupiah(amount)}</strong>
          </li>
        ))}
      </ul>
      <p className="story-panel-status"><CheckIcon size={16} aria-hidden /> Penerima mengonfirmasi pembayaran</p>
    </div>
  );
}
