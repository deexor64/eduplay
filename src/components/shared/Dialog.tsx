import { useLayoutEffect, useRef, type ReactNode } from "react";

type DialogProps = {
  label: string;
  children: ReactNode;
  onDismiss: () => void;
};

/** Use native modal focus containment, Escape handling and focus restoration. */
export default function Dialog({ label, children, onDismiss }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className="m-auto w-fit max-w-[94vw] max-h-[90dvh] overflow-auto bg-transparent rounded-2xl backdrop:bg-black/40"
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
    >
      {children}
    </dialog>
  );
}
