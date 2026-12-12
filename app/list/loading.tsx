import { Bone, RowSkeleton, Screen } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Screen className="pt-4">
      <div className="flex items-baseline justify-between px-4 md:px-6">
        <Bone className="h-7 w-28" />
        <Bone className="h-4 w-14" />
      </div>
      <div className="mt-4 flex gap-2 overflow-hidden px-4 md:px-6">
        {[100, 118, 104, 84, 90].map((w, i) => (
          <div key={i} className="shrink-0" style={{ width: w }}>
            <Bone className="h-8 rounded-full" />
          </div>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 px-4 sm:grid-cols-2 md:px-6 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <RowSkeleton key={i} />
        ))}
      </div>
    </Screen>
  );
}
