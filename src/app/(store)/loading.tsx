import { ProductCardSkeleton } from "@/components/products/ProductCard";
import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <Container className="py-3" aria-busy="true">
      <Skeleton className="aspect-[16/9] w-full md:aspect-[3/1]" />
      <div className="mt-4 grid grid-cols-2 gap-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 12 }, (_, i) => <ProductCardSkeleton key={i} />)}
      </div>
    </Container>
  );
}
