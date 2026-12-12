import { Bone, RowSkeleton, Screen } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Screen className="px-4 pt-4 md:px-6">
      <Bone className="h-7 w-32" />
      <Bone className="mt-2 h-3.5 w-72 max-w-full" />
      {[0, 1].map((g) => (
        <div key={g} className="mt-6 space-y-2">
          <Bone className="h-4 w-36" />
          <RowSkeleton />
          <RowSkeleton />
        </div>
      ))}
    </Screen>
  );
}
