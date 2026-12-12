import { Bone, Screen } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Screen className="mx-auto max-w-xl space-y-6 px-4 py-5">
      <div className="flex items-center gap-3">
        <Bone className="h-[84px] w-14 shrink-0" />
        <div className="flex-1 space-y-2">
          <Bone className="h-5 w-2/3" />
          <Bone className="h-3 w-1/3" />
        </div>
      </div>
      <div className="flex gap-2">
        <Bone className="h-9 w-20 rounded-full" />
        <Bone className="h-9 w-24 rounded-full" />
        <Bone className="h-9 w-28 rounded-full" />
      </div>
      <div className="flex gap-1.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <Bone key={i} className="h-12 w-12 rounded-xl" />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {[80, 96, 64, 104, 92, 90].map((w, i) => (
          <div key={i} style={{ width: w }}>
            <Bone className="h-9 rounded-full" />
          </div>
        ))}
      </div>
      <Bone className="h-32 rounded-2xl" />
      <Bone className="h-28 rounded-2xl" />
    </Screen>
  );
}
