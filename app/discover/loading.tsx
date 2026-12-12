import { Bone, RailSkeleton, Screen } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Screen>
      <Bone className="h-[48vw] max-h-[380px] min-h-[220px] rounded-none md:mx-6 md:mt-6 md:rounded-2xl" />
      <Bone className="mx-4 mt-4 h-12 rounded-2xl md:mx-6" />
      <div className="mt-3 flex gap-2 px-4 md:px-6">
        {[48, 76, 92, 68].map((w) => (
          <div key={w} style={{ width: w }}>
            <Bone className="h-9 rounded-full" />
          </div>
        ))}
      </div>
      <RailSkeleton />
      <RailSkeleton />
      <RailSkeleton />
    </Screen>
  );
}
