package de.thi.terramax.outlook;

import io.vertx.core.http.HttpMethod;
import io.vertx.ext.web.Router;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;

@ApplicationScoped
public class OutlookCallbackOriginFilter {

    void register(@Observes Router router) {
        router.route().order(-100000).handler(context -> {
            String origin = context.request().getHeader("Origin");

            boolean callbackOrigin = "null".equals(origin)
                    || "https://login.microsoftonline.com".equals(origin)
                    || "https://login.live.com".equals(origin);

            boolean outlookCallback = HttpMethod.POST.equals(context.request().method())
                    && "/outlook/callback".equals(context.request().path());

            if (callbackOrigin && !outlookCallback) {
                context.response().setStatusCode(403).end();
                return;
            }

            context.next();
        });
    }
}
