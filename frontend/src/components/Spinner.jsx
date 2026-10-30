export default function Spinner({ full = false }) {
  const el = <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-gray-900" />
  return full ? <div className="flex min-h-[40vh] items-center justify-center">{el}</div> : el
}
