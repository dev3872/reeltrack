import { Bone, RailSkeleton, Screen } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Screen>
      <Bone className="h-44 rounded-none md:mx-6 md:mt-6 md:h-72 md:rounded-2xl" />
      <div className="relative -mt-24 flex flex-col gap-5 px-4 md:-mt-32 md:flex-row md:px-10">
        <Bone className="aspect-[2/3] w-32 shrink-0 rounded-xl ring-4 ring-ink md:w-52" />
        <div className="flex-1 md:pt-24">
          <Bone className="h-8 w-3/4 max-w-md" />
          <Bone className="mt-3 h-4 w-1/2 max-w-xs" />
          <div className="mt-3 flex gap-1.5">
            <Bone className="h-6 w-20 rounded-full" />
            <Bone className="h-6 w-24 rounded-full" />
          </div>
          <div className="mt-5 flex max-w-xl gap-2">
            <Bone className="h-12 flex-1 rounded-xl" />
            <Bone className="h-12 w-28 rounded-xl" />
          </div>
          <Bone className="mt-3 h-32 max-w-xl rounded-2xl" />
        </div>
      </div>
      <div className="mt-8 space-y-2.5 px-4 md:px-6">
        <Bone className="h-5 w-28" />
        <Bone className="h-3.5 w-full max-w-2xl" />
        <Bone className="h-3.5 w-full max-w-2xl" />
        <Bone className="h-3.5 w-2/3 max-w-xl" />
      </div>
      <RailSkeleton count={6} />
    </Screen>
  );
}
