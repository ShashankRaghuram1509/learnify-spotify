package com.learnify.placement.boards;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.function.Supplier;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.HtmlUtils;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;

/**
 * Searches Adzuna and JSearch (Google for Jobs) for openings in India. Both have small free quotas, so equal searches
 * share one answer for 30 minutes. A board that fails is skipped; the others still answer.
 */
@Slf4j
@Component
public class JobBoards {

    private static final int PER_PAGE = 20;

    private final JobBoardProperties config;
    private final RestClient restClient;
    private final Cache<String, List<ExternalJob>> cache = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofMinutes(30)).maximumSize(500).build();

    public JobBoards(JobBoardProperties config, RestClient.Builder builder) {
        this.config = config;
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(12));
        // A fresh client: the user's bearer token must never be relayed to a job board.
        this.restClient = builder.clone().requestFactory(factory).build();
    }

    public boolean isConfigured() {
        return hasAdzuna() || hasJSearch();
    }

    public List<ExternalJob> search(String keywords, String location, int page) {
        String what = keywords.trim().toLowerCase(Locale.ROOT);
        String where = location == null || location.isBlank() ? "India" : location.trim();
        List<ExternalJob> result = new ArrayList<>();
        if (hasAdzuna()) {
            result.addAll(cached("adzuna", what, where, page, () -> adzuna(what, where, page)));
        }
        if (hasJSearch()) {
            result.addAll(cached("jsearch", what, where, page, () -> jsearch(what, where, page)));
        }
        result.sort(Comparator.comparing(ExternalJob::postedAt, Comparator.nullsLast(Comparator.reverseOrder())));
        return result;
    }

    private List<ExternalJob> cached(String board, String what, String where, int page, Supplier<List<ExternalJob>> search) {
        String key = board + "|" + what + "|" + where.toLowerCase(Locale.ROOT) + "|" + page;
        List<ExternalJob> known = cache.getIfPresent(key);
        if (known != null) {
            return known;
        }
        try {
            List<ExternalJob> found = search.get();
            cache.put(key, found);
            return found;
        } catch (RestClientException e) {
            // The message can contain the request URL with the keys in it.
            log.warn("Job board {} did not answer: {}", board, e.getClass().getSimpleName());
            return List.of();
        }
    }

    private List<ExternalJob> adzuna(String what, String where, int page) {
        URI uri = UriComponentsBuilder.fromUriString("https://api.adzuna.com/v1/api/jobs/in/search/{page}")
                .queryParam("app_id", "{id}").queryParam("app_key", "{key}").queryParam("results_per_page", PER_PAGE)
                .queryParam("what", "{what}").queryParam("where", "{where}")
                .encode().buildAndExpand(page, config.getAdzunaAppId(), config.getAdzunaApiKey(), what, where).toUri();
        JsonNode body = restClient.get().uri(uri).retrieve().body(JsonNode.class);
        List<ExternalJob> jobs = new ArrayList<>();
        if (body != null) {
            for (JsonNode j : body.path("results")) {
                jobs.add(new ExternalJob("adzuna", text(j, "id"), text(j, "title"), text(j.path("company"), "display_name"),
                        text(j.path("location"), "display_name"), plain(text(j, "description")), number(j, "salary_min"),
                        number(j, "salary_max"), text(j, "contract_type"), instant(text(j, "created")), text(j, "redirect_url")));
            }
        }
        return usable(jobs);
    }

    private List<ExternalJob> jsearch(String what, String where, int page) {
        URI uri = UriComponentsBuilder.fromUriString("https://jsearch.p.rapidapi.com/search")
                .queryParam("query", "{query}").queryParam("page", page).queryParam("num_pages", 1).queryParam("country", "in")
                .encode().buildAndExpand(what + " in " + where).toUri();
        JsonNode body = restClient.get().uri(uri).header("X-RapidAPI-Key", config.getRapidapiKey())
                .header("X-RapidAPI-Host", "jsearch.p.rapidapi.com").retrieve().body(JsonNode.class);
        List<ExternalJob> jobs = new ArrayList<>();
        if (body != null) {
            for (JsonNode j : body.path("data")) {
                String city = text(j, "job_city");
                jobs.add(new ExternalJob("jsearch", text(j, "job_id"), text(j, "job_title"), text(j, "employer_name"),
                        city == null ? where : city, plain(text(j, "job_description")), number(j, "job_min_salary"),
                        number(j, "job_max_salary"), text(j, "job_employment_type"), instant(text(j, "job_posted_at_datetime_utc")),
                        text(j, "job_apply_link")));
            }
        }
        return usable(jobs);
    }

    private static List<ExternalJob> usable(List<ExternalJob> jobs) {
        return jobs.stream().filter(j -> j.id() != null && j.title() != null && j.url() != null
                && j.url().toLowerCase(Locale.ROOT).startsWith("http")).toList();
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (value.isMissingNode() || value.isNull()) {
            return null;
        }
        String text = value.asString("").trim();
        return text.isEmpty() ? null : text;
    }

    private static String plain(String text) {
        if (text == null) {
            return null;
        }
        String clean = HtmlUtils.htmlUnescape(text.replaceAll("<[^>]+>", " ")).replaceAll("[ \\t]+", " ").trim();
        return clean.length() > 600 ? clean.substring(0, 599) + "…" : clean;
    }

    private static BigDecimal number(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isNumber() ? value.decimalValue() : null;
    }

    private static Instant instant(String value) {
        try {
            return value == null ? null : Instant.parse(value);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private boolean hasAdzuna() {
        return StringUtils.hasText(config.getAdzunaAppId()) && StringUtils.hasText(config.getAdzunaApiKey());
    }

    private boolean hasJSearch() {
        return StringUtils.hasText(config.getRapidapiKey());
    }

    public record ExternalJob(String source, String id, String title, String company, String location, String description,
                              BigDecimal salaryMin, BigDecimal salaryMax, String employmentType, Instant postedAt, String url) {
    }
}
