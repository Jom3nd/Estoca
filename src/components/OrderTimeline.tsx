import type { Order, OrderStatus } from "../lib/types";
import { dateTime } from "../lib/format";
import { Icon, cx } from "./ui";

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: "separacao", label: "Em separação" },
  { status: "enviado", label: "A caminho" },
  { status: "entregue", label: "Entregue" },
];

/** Linha do tempo do pedido, com a etapa atual destacada. */
export function OrderTimeline({ order }: { order: Order }) {
  if (order.status === "cancelado") {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-clay-50 px-3.5 py-2.5 text-[13.5px] font-medium text-clay-600">
        <Icon name="alert" className="h-4 w-4" />
        Pedido cancelado. O estoque foi devolvido automaticamente.
      </div>
    );
  }
  const current = STEPS.findIndex((s) => s.status === order.status);
  return (
    <ol className="flex items-start">
      {STEPS.map((step, i) => {
        const done = i <= current;
        const reached = order.history.find((h) => h.status === step.status);
        return (
          <li key={step.status} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && (
              <span
                className={cx(
                  "absolute right-1/2 top-[13px] h-0.5 w-full transition-colors duration-500",
                  i <= current ? "bg-pine-500" : "bg-paper-3",
                )}
                aria-hidden="true"
              />
            )}
            <span
              className={cx(
                "relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 transition-all duration-500",
                done ? "border-pine-500 bg-pine-500 text-white" : "border-paper-3 bg-white text-ink-4",
                i === current && order.status !== "entregue" && "ring-4 ring-pine-100",
              )}
            >
              {done ? <Icon name="check" className="h-3.5 w-3.5" /> : <span className="h-1.5 w-1.5 rounded-full bg-paper-3" />}
            </span>
            <span className={cx("mt-2 text-[12.5px] font-semibold", done ? "text-ink" : "text-ink-4")}>{step.label}</span>
            <span className="text-[11.5px] text-ink-4">{reached ? dateTime(reached.at) : "—"}</span>
          </li>
        );
      })}
    </ol>
  );
}
