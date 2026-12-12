package com.rafaelomena.deckmagic;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebSettings;

public class MainActivity extends Activity {

    private static final int CAMERA_PERMISSION_REQUEST = 701;
    private PermissionRequest pendingCameraRequest;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WebView navegador = new WebView(this);

        WebSettings configuracoes = navegador.getSettings();
        configuracoes.setJavaScriptEnabled(true);
        configuracoes.setDomStorageEnabled(true);
        configuracoes.setMediaPlaybackRequiresUserGesture(false);

        navegador.setWebViewClient(new WebViewClient());

        navegador.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    Uri origin = request.getOrigin();

                    boolean trustedOrigin = origin != null
                        && "https".equals(origin.getScheme())
                        && "montador-deck-magic.onrender.com".equals(origin.getHost());

                    boolean asksForCamera = false;

                    for (String resource : request.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) {
                            asksForCamera = true;
                            break;
                        }
                    }

                    if (!trustedOrigin || !asksForCamera) {
                        request.deny();
                        return;
                    }

                    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M ||
                        checkSelfPermission(Manifest.permission.CAMERA)
                            == PackageManager.PERMISSION_GRANTED) {

                        request.grant(new String[]{
                            PermissionRequest.RESOURCE_VIDEO_CAPTURE
                        });

                    } else {
                        pendingCameraRequest = request;

                        requestPermissions(
                            new String[]{Manifest.permission.CAMERA},
                            CAMERA_PERMISSION_REQUEST
                        );
                    }
                });
            }
        });

        setContentView(navegador);

        navegador.loadUrl("https://montador-deck-magic.onrender.com/");
    }

    @Override
    public void onRequestPermissionsResult(
        int requestCode,
        String[] permissions,
        int[] grantResults
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);

        if (requestCode == CAMERA_PERMISSION_REQUEST
            && pendingCameraRequest != null) {

            if (grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED) {

                pendingCameraRequest.grant(new String[]{
                    PermissionRequest.RESOURCE_VIDEO_CAPTURE
                });

            } else {
                pendingCameraRequest.deny();
            }

            pendingCameraRequest = null;
        }
    }

    @Override
    public void onBackPressed() {
        super.onBackPressed();
    }
}

    @Override
    public void onBackPressed() {
        super.onBackPressed();
    }
}
