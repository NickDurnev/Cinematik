"use client";

import { use } from "react";

import { ActorInfo } from "@/components/app/ActorInfo";
import { useActorDetails } from "@/services/actors/query-hooks";

const ActorPage = ({ params }: { params: Promise<{ actorId: string }> }) => {
  const { actorId } = use(params);
  const { data } = useActorDetails({ actorId });

  if (!data) {
    return <div>Loading...</div>;
  }

  return <ActorInfo data={data} />;
};

export default ActorPage;
