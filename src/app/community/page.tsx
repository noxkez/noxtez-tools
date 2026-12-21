import {destinationMetadata} from "@/lib/seo";
import { Community } from "@/components/community";

export const metadata = destinationMetadata("/community");
export default function CommunityPage() {
  return <><h1 className="sr-only">Community</h1><Community/></>;
}
