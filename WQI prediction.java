import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

public class WaterQualityPrediction {

    // Fetch WQI data from MongoDB through Node.js API
    public static double[] fetchWQI() throws Exception {

        HttpClient client = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(10))
                .build();

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(
                    "http://127.0.0.1:3000/api/wqi-history"
                ))
                .timeout(Duration.ofSeconds(15))
                .GET()
                .build();

        HttpResponse<String> response = client.send(
                request,
                HttpResponse.BodyHandlers.ofString()
        );

        if (response.statusCode() != 200) {
            throw new RuntimeException(
                "API connection failed. Status: "
                + response.statusCode()
            );
        }

        String body = response.body().trim();

        if (body.isEmpty()) {
            throw new RuntimeException("No WQI data received!");
        }

        String[] lines = body.split("\\R");

        double[] values = new double[lines.length];

        for (int i = 0; i < lines.length; i++) {
            values[i] = Double.parseDouble(lines[i].trim());
        }

        return values;
    }

    // Linear Regression Prediction
    public static double predict(double[] values, int futureStep) {

        int n = values.length;

        double sumX = 0;
        double sumY = 0;
        double sumXY = 0;
        double sumX2 = 0;

        for (int i = 0; i < n; i++) {

            double x = i + 1;
            double y = values[i];

            sumX += x;
            sumY += y;
            sumXY += x * y;
            sumX2 += x * x;
        }

        double denominator = n * sumX2 - sumX * sumX;

        if (denominator == 0) {
            return values[n - 1];
        }

        double slope =
                (n * sumXY - sumX * sumY) / denominator;

        double intercept =
                (sumY - slope * sumX) / n;

        return intercept + slope * (n + futureStep);
    }

    public static void main(String[] args) {

        try {

            double[] historicalWQI = fetchWQI();

            if (historicalWQI.length < 2) {
                System.out.println("Not enough historical data!");
                return;
            }

            System.out.println("================================");
            System.out.println("GANGAWATCH AI FORECASTING SYSTEM");
            System.out.println("================================");

            System.out.println("MongoDB API Connection: Successful");

            System.out.println("\nHistorical WQI Readings:");

            for (double value : historicalWQI) {
                System.out.println(value);
            }

            System.out.println("\nAI Predictions:");

            for (int i = 1; i <= 3; i++) {

                double result = predict(historicalWQI, i);

                System.out.printf(
                    "Future Prediction %d: %.2f%n",
                    i,
                    result
                );
            }

            System.out.println("================================");

        } catch (Exception e) {

            System.out.println("Error: " + e.getMessage());
            e.printStackTrace();
        }
    }
}
