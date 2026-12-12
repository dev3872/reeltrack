import { Bone, Screen } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Screen className="mx-auto max-w-xl px-4 pt-5">
      <Bone className="h-8 w-64" />
      <Bone className="mt-4 h-12 rounded-2xl" />
      <Bone className="mt-6 h-4 w-28" />
      <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
        {Array.from({ length: 6 }, (_, i) => (
          <Bone key={i} className="aspect-[2/3] rounded-xl" />
        ))}
      </div>
    </Screen>
  );
}
