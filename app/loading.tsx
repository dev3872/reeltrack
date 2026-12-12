import { Bone, PostSkeleton, Screen } from "@/components/Skeleton";

// Home feed
export default function Loading() {
  return (
    <Screen className="pt-4 md:mx-auto md:max-w-2xl md:pt-8">
      <div className="px-4 md:px-0">
        <Bone className="h-8 w-64" />
        <Bone className="mt-2 h-3.5 w-48" />
      </div>
      <div className="mt-6 flex items-baseline justify-between px-4 md:px-0">
        <Bone className="h-5 w-20" />
        <Bone className="h-4 w-14" />
      </div>
      <div className="mt-3 flex gap-3 overflow-hidden px-4 md:px-0">
        {[0, 1].map((i) => (
          <div key={i} className="flex w-[272px] shrink-0 gap-3 rounded-2xl border border-line/60 p-2.5">
            <Bone className="h-[84px] w-14 shrink-0" />
            <div className="flex flex-1 flex-col gap-2 pt-1">
              <Bone className="h-4 w-3/4" />
              <Bone className="h-3 w-1/2" />
              <Bone className="mt-auto h-8 w-full" />
            </div>
          </div>
        ))}
      </div>
      <Bone className="mx-4 mt-6 h-12 rounded-2xl md:mx-0 md:max-w-sm" />
      <div className="mt-1">
        <PostSkeleton />
        <PostSkeleton />
        <PostSkeleton />
      </div>
    </Screen>
  );
}
