package br.com.eloapp;

import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.security.MessageDigest;
import java.util.Locale;

@CapacitorPlugin(name = "EloAppUpdater")
public class EloAppUpdaterPlugin extends Plugin {
    private static final String MIME_APK = "application/vnd.android.package-archive";
    private static final String PREFS = "elo_app_update_v1";
    private DownloadManager downloads;
    private SharedPreferences update;
    private BroadcastReceiver receiver;
    private volatile boolean foreground;

    @Override
    public void load() {
        downloads = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        update = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L);
                if (id < 0 || id != update.getLong("id", -1L)) return;
                int status = readDownload(id).status;
                if (status == DownloadManager.STATUS_SUCCESSFUL || status == DownloadManager.STATUS_FAILED) {
                    notifyListeners("downloadComplete", new JSObject().put("success", status == DownloadManager.STATUS_SUCCESSFUL));
                }
            }
        };
        IntentFilter filter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getContext().registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED);
        } else {
            getContext().registerReceiver(receiver, filter);
        }
    }

    private static final class Download {
        final int status;
        final int progress;

        Download(int status, int progress) {
            this.status = status;
            this.progress = progress;
        }
    }

    private Download readDownload(long id) {
        if (downloads == null || id < 0) return new Download(0, 0);
        try (Cursor cursor = downloads.query(new DownloadManager.Query().setFilterById(id))) {
            if (cursor != null && cursor.moveToFirst()) {
                int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                long size = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                long bytes = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                return new Download(status, size > 0 ? (int) Math.max(0, Math.min(100, bytes * 100.0 / size)) : 0);
            }
        }
        return new Download(0, 0);
    }

    private File apkFile(int versionCode) {
        File folder = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (folder == null) throw new IllegalStateException("Diretório de atualização indisponível.");
        return new File(folder, "elo-update-" + versionCode + ".apk");
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    }

    private long installedVersion() throws android.content.pm.PackageManager.NameNotFoundException {
        return versionOf(getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0));
    }

    private long versionOf(PackageInfo info) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? info.getLongVersionCode() : info.versionCode;
    }

    private JSObject state() {
        long id = update.getLong("id", -1L);
        int version = update.getInt("versionCode", 0);
        Download download = readDownload(id);
        boolean allowed = canInstall();
        String status = "ready";
        if (id >= 0) {
            switch (download.status) {
                case DownloadManager.STATUS_PENDING:
                case DownloadManager.STATUS_PAUSED:
                case DownloadManager.STATUS_RUNNING:
                    status = "downloading";
                    break;
                case DownloadManager.STATUS_SUCCESSFUL:
                    status = apkFile(version).isFile() ? (allowed ? "downloaded" : "permission") : "failed";
                    break;
                default:
                    status = "failed";
            }
        }
        String failure = update.getString("failure", "");
        JSObject result = new JSObject();
        result.put("versionCode", version);
        result.put("sha256", update.getString("sha256", ""));
        result.put("canInstall", allowed);
        result.put("status", failure.isEmpty() ? status : "failed");
        result.put("progress", download.progress);
        if (!failure.isEmpty()) result.put("message", failure);
        return result;
    }

    private Uri httpsUrl(PluginCall call) {
        Uri uri = Uri.parse(call.getString("url", ""));
        if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null) {
            throw new IllegalArgumentException("URL de atualização inválida.");
        }
        return uri;
    }

    @PluginMethod
    public synchronized void getState(PluginCall call) {
        try {
            if (update.getInt("versionCode", 0) > 0 && installedVersion() >= update.getInt("versionCode", 0)) {
                discardDownload();
                update.edit().clear().apply();
            }
            call.resolve(state());
        } catch (Exception error) {
            call.reject("Não foi possível consultar o download.", error);
        }
    }

    @PluginMethod
    public synchronized void downloadAndInstall(PluginCall call) {
        try {
            Uri url = httpsUrl(call);
            int versionCode = call.getInt("versionCode", 0);
            String hash = call.getString("sha256", "").toLowerCase(Locale.ROOT);
            if (versionCode <= installedVersion() || !hash.matches("[0-9a-f]{64}")) {
                call.reject("A versão ou o SHA-256 da atualização é inválido.");
                return;
            }
            if (downloads == null) {
                call.reject("Gerenciador de downloads indisponível.");
                return;
            }
            JSObject current = state();
            boolean sameRelease = update.getInt("versionCode", 0) == versionCode && hash.equals(update.getString("sha256", ""));
            String status = current.getString("status");
            if (sameRelease && ("downloading".equals(status) || "permission".equals(status) || "downloaded".equals(status))) {
                call.resolve(current);
                return;
            }

            discardDownload();
            File apk = apkFile(versionCode);
            if (apk.exists() && !apk.delete()) throw new IllegalStateException("Não foi possível limpar o download incompleto.");
            DownloadManager.Request request = new DownloadManager.Request(url);
            request.setTitle("Atualização do Elo " + call.getString("version", ""));
            request.setDescription("Baixando nova versão do Elo…");
            request.setMimeType(MIME_APK);
            // O instalador é aberto pelo Elo após a verificação do arquivo.
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE);
            request.setAllowedOverMetered(true);
            request.setAllowedOverRoaming(false);
            request.setDestinationUri(Uri.fromFile(apk));
            long id = downloads.enqueue(request);
            if (!update.edit().clear().putLong("id", id).putInt("versionCode", versionCode).putString("sha256", hash).commit()) {
                downloads.remove(id);
                throw new IllegalStateException("Não foi possível registrar o download.");
            }
            call.resolve(state());
        } catch (Exception error) {
            call.reject("Não foi possível iniciar a atualização.", error);
        }
    }

    private void discardDownload() {
        long id = update.getLong("id", -1L);
        if (id >= 0 && downloads != null) downloads.remove(id);
        int version = update.getInt("versionCode", 0);
        if (version > 0) {
            File apk = apkFile(version);
            if (apk.exists()) apk.delete();
        }
    }

    private boolean validApk(File apk, int versionCode, String expected) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (FileInputStream input = new FileInputStream(apk)) {
            byte[] buffer = new byte[64 * 1024];
            for (int bytes; (bytes = input.read(buffer)) != -1;) digest.update(buffer, 0, bytes);
        }
        StringBuilder hash = new StringBuilder(64);
        for (byte value : digest.digest()) hash.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        if (!expected.equals(hash.toString())) return false;
        PackageInfo info = getContext().getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(), 0);
        return info != null && getContext().getPackageName().equals(info.packageName) && versionOf(info) == versionCode;
    }

    @PluginMethod
    public synchronized void openInstaller(PluginCall call) {
        try {
            int version = update.getInt("versionCode", 0);
            if (version != call.getInt("versionCode", 0)
                || !update.getString("sha256", "").equalsIgnoreCase(call.getString("sha256", ""))) {
                call.reject("O download não corresponde à versão atual.");
                return;
            }
            if (version <= installedVersion() || readDownload(update.getLong("id", -1L)).status != DownloadManager.STATUS_SUCCESSFUL) {
                call.reject("A atualização ainda não foi baixada.");
                return;
            }
            File apk = apkFile(version);
            if (!apk.isFile() || !validApk(apk, version, update.getString("sha256", ""))) {
                discardDownload();
                String error = "O arquivo não passou na verificação. Baixe de novo.";
                update.edit().putLong("id", -1L).putString("failure", error).apply();
                call.reject(error);
                return;
            }
            Intent intent;
            if (!canInstall()) {
                intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            } else {
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(uri, MIME_APK);
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
            launch(call, intent);
        } catch (Exception error) {
            call.reject("Não foi possível abrir o instalador.", error);
        }
    }

    @PluginMethod
    public void openBrowser(PluginCall call) {
        try {
            launch(call, new Intent(Intent.ACTION_VIEW, httpsUrl(call)));
        } catch (Exception error) {
            call.reject("Não foi possível abrir o navegador.", error);
        }
    }

    private void launch(PluginCall call, Intent intent) {
        getActivity().runOnUiThread(() -> {
            if (!foreground && !getActivity().hasWindowFocus()) {
                call.reject("Volte ao Elo para concluir a atualização.");
                return;
            }
            try {
                getActivity().startActivity(intent);
                call.resolve();
            } catch (Exception error) {
                call.reject("O Android não conseguiu abrir esta tela.", error);
            }
        });
    }

    @Override
    protected void handleOnResume() {
        foreground = true;
        notifyListeners("resume", new JSObject());
    }

    @Override
    protected void handleOnPause() { foreground = false; }

    @Override
    protected void handleOnDestroy() {
        if (receiver != null) getContext().unregisterReceiver(receiver);
        super.handleOnDestroy();
    }
}
