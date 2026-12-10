export function Spinner() {
  return (
    <div
      role="status"
      aria-label="Yükleniyor"
      className="mx-auto my-6 size-7 animate-[spin_0.8s_linear_infinite] rounded-full border-[3px] border-line border-t-brand"
    />
  );
}
