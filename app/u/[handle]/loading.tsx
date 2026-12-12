import { Bone, Screen } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Screen className="pt-5 md:mx-auto md:max-w-2xl md:pt-8">
      <div className="flex items-center gap-4 px-4 md:px-0">
        <Bone className="h-[76px] w-[76px] shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <Bone className="h-6 w-40" />
          <Bone className="h-3.5 w-24" />
        </div>
        <Bone className="h-9 w-24 rounded-full" />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 px-4 md:px-0">
        {[0, 1, 2].map((i) => (
          <Bone key={i} className="h-[60px] rounded-2xl" />
        ))}
      </div>
      <Bone className="mx-4 mt-3 h-36 rounded-2xl md:mx-0" />
      <div className="mt-5 grid grid-cols-4 gap-2 px-4 md:px-0">
        {[0, 1, 2, 3].map((i) => (
          <Bone key={i} className="aspect-[2/3] rounded-xl" />
        ))}
      </div>
      <div className="mt-6 flex gap-6 border-b border-line px-4 pb-3 md:px-0">
        <Bone className="h-4 w-12" />
        <Bone className="h-4 w-16" />
        <Bone className="h-4 w-12" />
      </div>
      <div className="space-y-3 px-4 pt-4 md:px-0">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <Bone className="h-9 w-9 shrink-0" />
            <Bone className="h-[54px] w-9 shrink-0 rounded-md" />
            <div className="flex-1 space-y-2">
              <Bone className="h-3.5 w-1/2" />
              <Bone className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </Screen>
  );
}
