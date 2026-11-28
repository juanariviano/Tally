import { formatRupiah } from "@tally/core";
import { calculateLunchReceipt, people, sharedDish } from "./receipt-example";
import { ReceiptPrinter } from "./receipt-printer";
import "./lunch-receipt.css";

const example = calculateLunchReceipt(people, sharedDish.price, true, true);

export function LunchReceipt() {
  return (
    <ReceiptPrinter>
      <div className="lunch-receipt-masthead">
        <span className="lunch-receipt-wordmark">Tally</span>
        <span>Struk bersama</span>
      </div>
      <p className="lunch-receipt-title">Makan siang</p>
      <dl className="lunch-receipt-items">
        {people.map((person) => (
          <div key={person.id}>
            <dt>{person.item}</dt>
            <dd>{formatRupiah(person.price)}</dd>
          </div>
        ))}
        <div>
          <dt>{sharedDish.name}</dt>
          <dd>{formatRupiah(sharedDish.price)}</dd>
        </div>
      </dl>
      <dl className="lunch-receipt-charges">
        <div><dt>Layanan 5%</dt><dd>{formatRupiah(example.serviceFee)}</dd></div>
        <div><dt>PB1 10%</dt><dd>{formatRupiah(example.taxFee)}</dd></div>
      </dl>
      <div className="lunch-receipt-total">
        <span>Total struk</span>
        <strong>{formatRupiah(example.total)}</strong>
      </div>
      <div className="lunch-receipt-stub">
        <p>Bagian tiap orang</p>
        <dl className="lunch-receipt-shares">
          {example.shares.map((share, index) => (
            <div key={share.memberId}>
              <dt>{people[index]!.name}</dt>
              <dd>{formatRupiah(share.amount)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </ReceiptPrinter>
  );
}
