import { WRAP } from "./layout";

/** A page's opening: its one heading and a line under it. */
export function PageIntro({ title, lead }: { title: string; lead: string }) {
  return (
    <div className={`${WRAP} py-14 md:py-24`}>
      <h1 className="max-w-[16em] text-4xl font-bold text-balance md:text-5xl">{title}</h1>
      <p className="mt-5 max-w-[34em] text-xl text-pretty text-muted-foreground">{lead}</p>
    </div>
  );
}
