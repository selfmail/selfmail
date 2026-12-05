import { DotIcon } from "./dot-icon";

export default function DashboardRewrite() {
  return (
    <div className="flex h-dvh w-full flex-col gap-2 bg-neutral-100 p-2 dark:bg-neutral-800">
      <header className="flex flex-row items-center justify-between gap-2">
        <div className="flex flex-row items-center gap-2">
          <div className="flex flex-row items-center gap-2 rounded-full px-4 py-2 pr-3 transition">
            <DotIcon pattern="list" /> <span>List</span>
          </div>
          <div className="flex flex-row items-center gap-2 rounded-full px-4 py-2 pr-3 transition">
            <DotIcon pattern="agents" />
            <span>Agents</span>
          </div>
        </div>
      </header>
      <div className="flex h-full w-full flex-col rounded-xl border border-border bg-white p-2 dark:bg-black">
        Hey
      </div>
    </div>
  );
}
