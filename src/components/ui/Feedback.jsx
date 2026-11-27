export default function Feedback({
  children,
  kind = "success",
  className = "",
  role,
}) {
  if (!children) return null;

  const classes = ["feedback", kind, className].filter(Boolean).join(" ");
  const liveRole = role || (kind === "error" ? "alert" : "status");

  return (
    <p className={classes} role={liveRole}>
      {children}
    </p>
  );
}
