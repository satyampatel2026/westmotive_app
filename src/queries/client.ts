import {QueryClient} from "@tanstack/react-query";

export const queryClient= new QueryClient({
    defaultOptions:{
    queries:{
        retry:1,
        staleTime:60000
    },
    mutations:{
        retry:false,
    },
    },
});

export const sessionKey=['session'] as const;
export const vehicleKey=['private','vehicle'] as const;

