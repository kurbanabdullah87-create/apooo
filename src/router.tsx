import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { AppLoadingState } from "@/components/app/AppLoadingState";
import { recordNavigationTiming } from "@/lib/navigation-timing";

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
    defaultViewTransition: false,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    defaultPendingMs: 300,
    defaultPendingMinMs: 0,
    defaultPendingComponent: AppLoadingState,
  });

  if (typeof window !== "undefined") {
    let startedAt: number | undefined;
    router.subscribe("onBeforeNavigate", () => {
      startedAt = window.performance.now();
    });
    router.subscribe("onResolved", () => {
      if (startedAt === undefined) return;
      recordNavigationTiming(window.performance.now() - startedAt);
      startedAt = undefined;
    });
  }
  return router;
};

type AppRouter = ReturnType<typeof createAppRouter>;
let routerInstance: AppRouter | undefined;
export const getRouter = (): AppRouter => (routerInstance ??= createAppRouter());
