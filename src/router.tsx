import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { AppLoadingState } from "@/components/app/AppLoadingState";

let authSessionActive = false;
export const setRouterAuthState = (active: boolean) => { authSessionActive = active; };

const createAppRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60_000,
        gcTime: 2 * 60 * 60_000,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        retry: 1,
      },
    },
  });
  queryClient.setQueryDefaults(["customers"], { staleTime: 5 * 60_000 });
  queryClient.setQueryDefaults(["work", "job"], { staleTime: 30_000 });
  queryClient.setQueryDefaults(["work", "equipment"], { staleTime: 2 * 60_000 });
  queryClient.setQueryDefaults(["work", "settings"], { staleTime: 60 * 60_000 });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultViewTransition: { types: ({ fromLocation, toLocation }) => {
      const fromAuth = fromLocation?.pathname.startsWith("/auth") ?? true;
      const toAuth = toLocation.pathname.startsWith("/auth");
      return authSessionActive && !fromAuth && !toAuth ? ["authenticated"] : false;
    } },
    defaultPreloadStaleTime: 0,
    defaultPendingMs: 400,
    defaultPendingComponent: AppLoadingState,
  });

  return router;
};

type AppRouter = ReturnType<typeof createAppRouter>;
let routerInstance: AppRouter | undefined;
export const getRouter = (): AppRouter => (routerInstance ??= createAppRouter());
