import { Bone, Screen } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Screen className="pt-5 md:mx-auto md:max-w-2xl md:pt-8">
      <Bone className="mx-4 h-7 w-44 md:mx-0" />
      <div className="mt-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-start gap-3 px-4 py-3 md:px-0">
            <Bone className="h-10 w-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2 pt-0.5">
              <Bone className="h-3.5 w-4/5" />
              <Bone className="h-3 w-16" />
            </div>
          </div>
        ))}
      </div>
    </Screen>
  );
}
