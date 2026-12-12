import { Bone, PostSkeleton, Screen } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Screen className="md:mx-auto md:max-w-2xl md:pt-6">
      <div className="flex items-center gap-3 px-4 pt-4 md:px-0">
        <Bone className="h-10 w-10 rounded-full" />
        <div className="flex-1 space-y-1.5">
          <Bone className="h-4 w-32" />
          <Bone className="h-3 w-20" />
        </div>
        <Bone className="h-9 w-20 rounded-full" />
      </div>
      <PostSkeleton />
      <Bone className="mx-4 mt-3 h-4 w-24 md:mx-0" />
      {[0, 1, 2].map((i) => (
        <div key={i} className={`flex gap-2.5 pr-4 pt-4 ${i === 1 ? "pl-14" : "pl-4"} md:pr-0`}>
          <Bone className="h-8 w-8 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Bone className="h-3 w-28" />
            <Bone className="h-3.5 w-11/12" />
          </div>
        </div>
      ))}
    </Screen>
  );
}
