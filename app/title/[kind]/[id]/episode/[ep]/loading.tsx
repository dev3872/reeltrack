import { Bone, Screen } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Screen className="md:mx-auto md:max-w-3xl md:pt-6">
      <Bone className="aspect-video w-full rounded-none md:rounded-2xl" />
      <div className="px-4 pt-4 md:px-0">
        <Bone className="h-4 w-20" />
        <Bone className="mt-2 h-8 w-3/4" />
        <Bone className="mt-3 h-4 w-1/2" />
        <div className="mt-5 flex gap-2">
          <Bone className="h-12 flex-1 rounded-xl" />
          <Bone className="h-12 w-28 rounded-xl" />
        </div>
        <div className="mt-6 space-y-2.5">
          <Bone className="h-3.5 w-full" />
          <Bone className="h-3.5 w-full" />
          <Bone className="h-3.5 w-3/5" />
        </div>
        <div className="mt-8 grid grid-cols-2 gap-2">
          <Bone className="h-16 rounded-2xl" />
          <Bone className="h-16 rounded-2xl" />
        </div>
      </div>
    </Screen>
  );
}
