export function EmptyState({ title, description, children }) {
  return (
    <div className="rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white px-6 py-12 text-center">
      <h2 className="text-[17px] font-semibold text-[#2B241D]">{title}</h2>
      {description && <p className="mx-auto mt-1.5 max-w-md text-[14px] leading-relaxed text-[#6B5A49]">{description}</p>}
      {children && <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{children}</div>}
    </div>
  );
}
