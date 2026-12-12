import { Bone, Screen } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Screen className="pt-4">
      <Bone className="mx-4 h-12 rounded-xl md:mx-6" />
      <div className="mt-3 flex gap-2 px-4 md:px-6">
        {[48, 76, 92, 68].map((w) => (
          <div key={w} style={{ width: w }}>
            <Bone className="h-9 rounded-full" />
          </div>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-3 gap-3 px-4 sm:grid-cols-4 md:grid-cols-5 md:gap-4 md:px-6 lg:grid-cols-6 xl:grid-cols-7">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i}>
            <Bone className="aspect-[2/3] w-full rounded-xl" />
            <Bone className="mt-2 h-3.5 w-4/5" />
          </div>
        ))}
      </div>
    </Screen>
  );
}
