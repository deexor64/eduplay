"use client";

type RegisterLogProps = {
  type: "info" | "error" | "success";
  message: string;
  timestamp: Date;
};

export default function RegisterLog(props: RegisterLogProps) {
  const { type, message, timestamp } = props;
  return (
    <div
      className="rounded bg-slate-900 p-3 text-white"
      role={type === "error" ? "alert" : "status"}
    >
      <pre className="whitespace-pre-wrap break-words">{message}</pre>
      <small>{timestamp.toLocaleTimeString()}</small>
    </div>
  );
}
