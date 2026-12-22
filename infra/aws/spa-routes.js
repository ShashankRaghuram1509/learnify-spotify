// CloudFront Function (viewer request) on the default behavior, which serves the web app from S3.
// Files keep their path; app routes such as /course/123 or /teach/curriculum/abc have no file extension
// and get the single-page app's index.html, which then shows the right screen.
function handler(event) {
  var request = event.request;
  var lastSegment = request.uri.split('/').pop();
  if (lastSegment.indexOf('.') === -1) {
    request.uri = '/index.html';
  }
  return request;
}
