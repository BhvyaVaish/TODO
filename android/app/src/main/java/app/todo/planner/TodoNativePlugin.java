package app.todo.planner;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.media.MediaRecorder;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.CalendarContract;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.GetCredentialUnsupportedException;
import androidx.credentials.exceptions.NoCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.Executor;
import org.json.JSONArray;

/**
 * Built-in native Android capabilities for TODO:
 * - Share-to-TODO (ACTION_SEND text, URLs, images, PDFs, .ics)
 * - Widget / launcher shortcut actions & deep-link invite codes
 * - Biometric unlock (Fingerprint / Face / Device Credential)
 * - Phone CalendarContract sync (offline, no OAuth required)
 * - Native file share/export (Backup JSON, Calendar .ics)
 * - External browser opener & light/dark system bar sync
 */
@CapacitorPlugin(
    name = "TodoNative",
    permissions = {
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        ),
        @Permission(
            alias = "mic",
            strings = { Manifest.permission.RECORD_AUDIO, Manifest.permission.MODIFY_AUDIO_SETTINGS }
        ),
        @Permission(
            alias = "calendar",
            strings = { Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR }
        )
    }
)
public class TodoNativePlugin extends Plugin {
    private static final int MAX_SHARE_BYTES = 12 * 1024 * 1024;
    private static final Object LOCK = new Object();
    private static JSObject pendingShare = null;
    private static JSObject pendingAction = null;
    private static String pendingInviteUrl = null;
    private static String pendingNoteId = null;
    private static TodoNativePlugin activeInstance = null;
    private MediaRecorder audioRecorder = null;
    private File audioFile = null;
    private long audioStartMs = 0L;

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    @Override
    protected void handleOnDestroy() {
        releaseAudioRecorder(true);
        if (activeInstance == this) activeInstance = null;
        super.handleOnDestroy();
    }

    static void dispatchShare(Context context, Intent intent) {
        if (intent == null) return;
        try {
            String action = intent.getAction();
            String type = intent.getType() != null ? intent.getType() : "";
            String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
            String text = intent.getStringExtra(Intent.EXTRA_TEXT);
            JSObject payload = new JSObject();
            payload.put("title", subject != null ? subject : "");
            payload.put("text", text != null ? text : "");
            payload.put("url", "");
            JSONArray files = new JSONArray();

            if (Intent.ACTION_SEND.equals(action)) {
                Uri stream = extractStreamUri(intent);
                if (stream != null) {
                    JSObject fileObj = readUriToFileJson(context.getContentResolver(), stream, type);
                    if (fileObj != null) files.put(fileObj);
                }
            }
            payload.put("files", files);

            boolean hasContent =
                !payload.getString("title", "").isEmpty() ||
                !payload.getString("text", "").isEmpty() ||
                files.length() > 0;
            if (!hasContent) return;

            TodoNativePlugin inst;
            synchronized (LOCK) {
                pendingShare = payload;
                inst = activeInstance;
            }
            if (inst != null) {
                JSObject toEmit;
                synchronized (LOCK) {
                    toEmit = pendingShare;
                    pendingShare = null;
                }
                if (toEmit != null) inst.notifyListeners("shareReceived", toEmit, true);
            }
        } catch (Exception ignored) {
        }
    }

    static void dispatchOpenNote(String noteId) {
        if (noteId == null || noteId.trim().isEmpty()) return;
        JSObject obj = new JSObject();
        obj.put("noteId", noteId.trim());
        TodoNativePlugin inst;
        synchronized (LOCK) {
            pendingNoteId = noteId.trim();
            inst = activeInstance;
        }
        if (inst != null) {
            String emit;
            synchronized (LOCK) {
                emit = pendingNoteId;
                pendingNoteId = null;
            }
            if (emit != null) {
                JSObject payload = new JSObject();
                payload.put("noteId", emit);
                inst.notifyListeners("openNote", payload, true);
            }
        }
    }

    static void dispatchShortcutAction(String action) {
        if (action == null || action.trim().isEmpty()) return;
        JSObject obj = new JSObject();
        obj.put("action", action.trim());
        TodoNativePlugin inst;
        synchronized (LOCK) {
            pendingAction = obj;
            inst = activeInstance;
        }
        if (inst != null) {
            JSObject toEmit;
            synchronized (LOCK) {
                toEmit = pendingAction;
                pendingAction = null;
            }
            if (toEmit != null) inst.notifyListeners("shortcutAction", toEmit, true);
        }
    }

    static void dispatchInviteUrl(String url) {
        if (url == null || url.trim().isEmpty()) return;
        TodoNativePlugin inst;
        synchronized (LOCK) {
            pendingInviteUrl = url.trim();
            inst = activeInstance;
        }
        if (inst != null) {
            String u;
            synchronized (LOCK) {
                u = pendingInviteUrl;
                pendingInviteUrl = null;
            }
            if (u != null) {
                JSObject obj = new JSObject();
                obj.put("url", u);
                inst.notifyListeners("inviteUrl", obj, true);
            }
        }
    }

    @SuppressWarnings("deprecation")
    private static Uri extractStreamUri(Intent intent) {
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
            return intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class);
        }
        return intent.getParcelableExtra(Intent.EXTRA_STREAM);
    }

    private static JSObject readUriToFileJson(ContentResolver cr, Uri uri, String fallbackMime) {
        try {
            String mime = cr.getType(uri);
            if (mime == null || mime.isEmpty()) mime = fallbackMime != null ? fallbackMime : "application/octet-stream";
            String name = "shared-file";
            long size = -1;
            Cursor cursor = null;
            try {
                cursor = cr.query(uri, new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }, null, null, null);
                if (cursor != null && cursor.moveToFirst()) {
                    int nIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    int sIdx = cursor.getColumnIndex(OpenableColumns.SIZE);
                    if (nIdx >= 0 && !cursor.isNull(nIdx)) name = cursor.getString(nIdx);
                    if (sIdx >= 0 && !cursor.isNull(sIdx)) size = cursor.getLong(sIdx);
                }
            } finally {
                if (cursor != null) cursor.close();
            }
            if (size > MAX_SHARE_BYTES) return null;

            InputStream in = cr.openInputStream(uri);
            if (in == null) return null;
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int total = 0;
            int read;
            try {
                while ((read = in.read(buf)) != -1) {
                    total += read;
                    if (total > MAX_SHARE_BYTES) return null;
                    bos.write(buf, 0, read);
                }
            } finally {
                in.close();
            }
            JSObject out = new JSObject();
            out.put("name", name);
            out.put("type", mime);
            out.put("base64", Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP));
            return out;
        } catch (Exception e) {
            return null;
        }
    }

    @PluginMethod
    public void takePendingShare(PluginCall call) {
        JSObject out;
        synchronized (LOCK) {
            out = pendingShare;
            pendingShare = null;
        }
        JSObject ret = new JSObject();
        ret.put("payload", out);
        call.resolve(ret);
    }

    @PluginMethod
    public void takePendingAction(PluginCall call) {
        JSObject out;
        synchronized (LOCK) {
            out = pendingAction;
            pendingAction = null;
        }
        JSObject ret = new JSObject();
        ret.put("action", out != null ? out.getString("action", "") : "");
        call.resolve(ret);
    }

    @PluginMethod
    public void takePendingInviteUrl(PluginCall call) {
        String url;
        synchronized (LOCK) {
            url = pendingInviteUrl;
            pendingInviteUrl = null;
        }
        JSObject ret = new JSObject();
        ret.put("url", url != null ? url : "");
        call.resolve(ret);
    }

    /* ---------------- Native Google Sign-In (Credential Manager) ---------------- */

    private String resolveDefaultWebClientId() {
        int id = getContext().getResources().getIdentifier(
            "default_web_client_id",
            "string",
            getContext().getPackageName()
        );
        if (id == 0) return "";
        try {
            String v = getContext().getString(id);
            return v != null ? v.trim() : "";
        } catch (Exception e) {
            return "";
        }
    }

    private String resolveServerClientId(String overrideId) {
        if (overrideId != null && !overrideId.trim().isEmpty()) return overrideId.trim();
        return resolveDefaultWebClientId();
    }

    @PluginMethod
    public void googleSignInStatus(PluginCall call) {
        String bundled = resolveDefaultWebClientId();
        JSObject ret = new JSObject();
        ret.put("configured", !bundled.isEmpty());
        ret.put("hasGoogleServices", !bundled.isEmpty());
        ret.put("clientId", bundled);
        call.resolve(ret);
    }

    @PluginMethod
    public void googleSignIn(PluginCall call) {
        final String serverClientId = resolveServerClientId(call.getString("serverClientId", ""));
        if (serverClientId.isEmpty()) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("needsConfig", true);
            ret.put("error", "Add your Firebase Web Client ID (or rebuild with google-services.json) to turn on native Google Sign-In.");
            call.resolve(ret);
            return;
        }
        if (getActivity() == null) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", "Activity unavailable");
            call.resolve(ret);
            return;
        }
        getActivity().runOnUiThread(() -> runGoogleCredentialRequest(call, serverClientId, false));
    }

    private void runGoogleCredentialRequest(PluginCall call, String serverClientId, boolean forceButtonFlow) {
        try {
            CredentialManager cm = CredentialManager.create(getActivity());
            GetCredentialRequest.Builder reqBuilder = new GetCredentialRequest.Builder();
            if (forceButtonFlow) {
                GetSignInWithGoogleOption signInOpt = new GetSignInWithGoogleOption.Builder(serverClientId).build();
                reqBuilder.addCredentialOption(signInOpt);
            } else {
                GetGoogleIdOption googleOpt = new GetGoogleIdOption.Builder()
                    .setFilterByAuthorizedAccounts(false)
                    .setServerClientId(serverClientId)
                    .setAutoSelectEnabled(false)
                    .build();
                reqBuilder.addCredentialOption(googleOpt);
            }

            cm.getCredentialAsync(
                getActivity(),
                reqBuilder.build(),
                null,
                ContextCompat.getMainExecutor(getContext()),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse response) {
                        handleGoogleCredentialResponse(call, response.getCredential());
                    }

                    @Override
                    public void onError(@NonNull GetCredentialException e) {
                        if (e instanceof GetCredentialCancellationException) {
                            JSObject ret = new JSObject();
                            ret.put("ok", false);
                            ret.put("canceled", true);
                            call.resolve(ret);
                            return;
                        }
                        if (!forceButtonFlow && (e instanceof NoCredentialException || e instanceof GetCredentialUnsupportedException)) {
                            runGoogleCredentialRequest(call, serverClientId, true);
                            return;
                        }
                        String msg = e.getMessage() != null ? e.getMessage() : "Google Sign-In failed.";
                        JSObject ret = new JSObject();
                        ret.put("ok", false);
                        ret.put("error", msg);
                        ret.put("code", e.getType());
                        call.resolve(ret);
                    }
                }
            );
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", e.getMessage() != null ? e.getMessage() : "Google Sign-In unavailable on this device.");
            call.resolve(ret);
        }
    }

    private void handleGoogleCredentialResponse(PluginCall call, Credential credential) {
        if (!(credential instanceof CustomCredential)) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", "Unexpected credential type returned by Android.");
            call.resolve(ret);
            return;
        }
        CustomCredential custom = (CustomCredential) credential;
        if (!GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(custom.getType())) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", "Unsupported sign-in credential type.");
            call.resolve(ret);
            return;
        }
        try {
            GoogleIdTokenCredential tokenCred = GoogleIdTokenCredential.createFrom(custom.getData());
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("idToken", tokenCred.getIdToken());
            ret.put("email", tokenCred.getId());
            ret.put("displayName", tokenCred.getDisplayName() != null ? tokenCred.getDisplayName() : "");
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", "Could not read Google sign-in token.");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void googleSignOut(PluginCall call) {
        try {
            CredentialManager cm = CredentialManager.create(getContext());
            cm.clearCredentialStateAsync(
                new ClearCredentialStateRequest(),
                null,
                ContextCompat.getMainExecutor(getContext()),
                new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override
                    public void onResult(Void result) {
                        call.resolve();
                    }

                    @Override
                    public void onError(@NonNull ClearCredentialException e) {
                        call.resolve();
                    }
                }
            );
        } catch (Exception e) {
            call.resolve();
        }
    }

    /* ---------------- Biometric Unlock ---------------- */

    private int authFlags() {
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
            return BiometricManager.Authenticators.BIOMETRIC_STRONG
                | BiometricManager.Authenticators.BIOMETRIC_WEAK
                | BiometricManager.Authenticators.DEVICE_CREDENTIAL;
        }
        return BiometricManager.Authenticators.BIOMETRIC_WEAK;
    }

    @PluginMethod
    public void biometricStatus(PluginCall call) {
        BiometricManager bm = BiometricManager.from(getContext());
        int strong = bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.BIOMETRIC_WEAK);
        int combined = bm.canAuthenticate(authFlags());
        boolean bioReady = strong == BiometricManager.BIOMETRIC_SUCCESS;
        boolean devReady = combined == BiometricManager.BIOMETRIC_SUCCESS;
        JSObject ret = new JSObject();
        ret.put("available", strong != BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE && strong != BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE);
        ret.put("enrolled", devReady);
        ret.put("biometric", bioReady);
        ret.put("label", bioReady ? "Fingerprint / Face" : (devReady ? "Device lock" : ""));
        call.resolve(ret);
    }

    @PluginMethod
    public void biometricAuthenticate(PluginCall call) {
        final String title = call.getString("title", "Unlock TODO");
        final String subtitle = call.getString("subtitle", "Confirm your identity to open your planner");
        if (getActivity() == null) {
            call.reject("Activity unavailable");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                Executor executor = ContextCompat.getMainExecutor(getContext());
                BiometricPrompt prompt = new BiometricPrompt(
                    getActivity(),
                    executor,
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                            JSObject ret = new JSObject();
                            ret.put("ok", true);
                            call.resolve(ret);
                        }

                        @Override
                        public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                            JSObject ret = new JSObject();
                            ret.put("ok", false);
                            ret.put("code", errorCode);
                            ret.put("error", errString.toString());
                            call.resolve(ret);
                        }

                        @Override
                        public void onAuthenticationFailed() {
                            // Keep prompt open for retry; BiometricPrompt handles UI feedback.
                        }
                    }
                );
                BiometricPrompt.PromptInfo.Builder b = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setSubtitle(subtitle);
                int flags = authFlags();
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
                    b.setAllowedAuthenticators(flags);
                } else {
                    b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK);
                    b.setNegativeButtonText("Use PIN");
                }
                prompt.authenticate(b.build());
            } catch (Exception e) {
                JSObject ret = new JSObject();
                ret.put("ok", false);
                ret.put("error", e.getMessage() != null ? e.getMessage() : "Biometric prompt unavailable");
                call.resolve(ret);
            }
        });
    }

    /* ---------------- Phone CalendarContract Sync ---------------- */

    private boolean hasCalendarPermission() {
        return getPermissionState("calendar") == PermissionState.GRANTED;
    }

    @PluginMethod
    public void calendarStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", true);
        ret.put("granted", hasCalendarPermission());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestCalendarPermission(PluginCall call) {
        if (hasCalendarPermission()) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("calendar", call, "calendarPermissionCallback");
    }

    @PermissionCallback
    private void calendarPermissionCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", hasCalendarPermission());
        call.resolve(ret);
    }

    private long pickWritableCalendarId(ContentResolver cr) {
        String[] proj = new String[] {
            CalendarContract.Calendars._ID,
            CalendarContract.Calendars.IS_PRIMARY,
            CalendarContract.Calendars.VISIBLE,
            CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL
        };
        String sel = CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL + " >= ? AND "
            + CalendarContract.Calendars.VISIBLE + " = 1";
        String[] args = new String[] { String.valueOf(CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR) };
        Cursor c = null;
        long fallback = -1;
        try {
            c = cr.query(CalendarContract.Calendars.CONTENT_URI, proj, sel, args, null);
            if (c != null) {
                while (c.moveToNext()) {
                    long id = c.getLong(0);
                    int primary = c.getInt(1);
                    if (primary == 1) return id;
                    if (fallback < 0) fallback = id;
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (c != null) c.close();
        }
        return fallback;
    }

    private long toAllDayUtcMs(int year, int month1Based, int day) {
        Calendar utc = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        utc.clear();
        utc.set(year, month1Based - 1, day, 0, 0, 0);
        return utc.getTimeInMillis();
    }

    @PluginMethod
    public void upsertCalendarEvent(PluginCall call) {
        if (!hasCalendarPermission()) {
            call.reject("Calendar permission not granted");
            return;
        }
        ContentResolver cr = getContext().getContentResolver();
        String existingId = call.getString("id", "");
        String title = call.getString("title", "TODO");
        String desc = call.getString("description", "Added by TODO");
        String loc = call.getString("location", "");
        String dateStr = call.getString("date", "");
        boolean allDay = call.getBoolean("allDay", true);
        long startMs = call.getLong("startMs", 0L);
        long endMs = call.getLong("endMs", 0L);

        if (allDay && dateStr != null && dateStr.matches("\\d{4}-\\d{2}-\\d{2}")) {
            String[] p = dateStr.split("-");
            startMs = toAllDayUtcMs(Integer.parseInt(p[0]), Integer.parseInt(p[1]), Integer.parseInt(p[2]));
            endMs = startMs + 86400000L;
        } else if (endMs <= startMs) {
            endMs = startMs + 86400000L;
        }

        try {
            long calId = pickWritableCalendarId(cr);
            if (calId < 0) {
                call.reject("No writable calendar found on this phone. Add a Google or local calendar first.");
                return;
            }
            ContentValues values = new ContentValues();
            values.put(CalendarContract.Events.TITLE, title);
            values.put(CalendarContract.Events.DESCRIPTION, desc);
            values.put(CalendarContract.Events.EVENT_LOCATION, loc);
            values.put(CalendarContract.Events.DTSTART, startMs);
            values.put(CalendarContract.Events.DTEND, endMs);
            values.put(CalendarContract.Events.ALL_DAY, allDay ? 1 : 0);
            values.put(CalendarContract.Events.EVENT_TIMEZONE, allDay ? "UTC" : TimeZone.getDefault().getID());

            long eventId = -1;
            if (existingId != null && !existingId.isEmpty()) {
                try {
                    long parsed = Long.parseLong(existingId);
                    Uri updUri = ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, parsed);
                    int rows = cr.update(updUri, values, null, null);
                    if (rows > 0) eventId = parsed;
                } catch (Exception ignored) {
                }
            }
            if (eventId < 0) {
                values.put(CalendarContract.Events.CALENDAR_ID, calId);
                Uri ins = cr.insert(CalendarContract.Events.CONTENT_URI, values);
                if (ins == null) {
                    call.reject("Failed to insert calendar event");
                    return;
                }
                eventId = Long.parseLong(ins.getLastPathSegment());
                // Add default 1-day and 1-hour alerts for new events
                int[] mins = new int[] { 1440, 60 };
                for (int m : mins) {
                    ContentValues rv = new ContentValues();
                    rv.put(CalendarContract.Reminders.EVENT_ID, eventId);
                    rv.put(CalendarContract.Reminders.MINUTES, m);
                    rv.put(CalendarContract.Reminders.METHOD, CalendarContract.Reminders.METHOD_ALERT);
                    try { cr.insert(CalendarContract.Reminders.CONTENT_URI, rv); } catch (Exception ignored) {}
                }
            }
            JSObject ret = new JSObject();
            ret.put("id", String.valueOf(eventId));
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "Calendar sync error");
        }
    }

    @PluginMethod
    public void deleteCalendarEvent(PluginCall call) {
        if (!hasCalendarPermission()) {
            call.resolve();
            return;
        }
        String existingId = call.getString("id", "");
        if (existingId == null || existingId.isEmpty()) {
            call.resolve();
            return;
        }
        try {
            long parsed = Long.parseLong(existingId);
            Uri uri = ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, parsed);
            getContext().getContentResolver().delete(uri, null, null);
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    /* ---------------- File Export, External Links & Theme Bars ---------------- */

    @PluginMethod
    public void shareFile(PluginCall call) {
        String rawName = call.getString("filename", "todo-export.txt");
        String content = call.getString("content", "");
        String mime = call.getString("mimeType", "text/plain");
        boolean isBase64 = Boolean.TRUE.equals(call.getBoolean("base64", false));
        String safeName = rawName.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (safeName.isEmpty()) safeName = "todo-export.txt";
        try {
            File dir = new File(getContext().getCacheDir(), "exports");
            if (!dir.exists() && !dir.mkdirs()) {
                call.reject("Could not prepare export folder");
                return;
            }
            File out = new File(dir, safeName);
            byte[] bytes = isBase64 ? Base64.decode(content, Base64.DEFAULT) : content.getBytes(StandardCharsets.UTF_8);
            try (FileOutputStream fos = new FileOutputStream(out)) {
                fos.write(bytes);
            }
            Uri uri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                out
            );
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(mime);
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.putExtra(Intent.EXTRA_SUBJECT, safeName);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(send, "Save or share " + safeName);
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "Could not export file");
        }
    }

    @PluginMethod
    public void openExternal(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || (!url.startsWith("http://") && !url.startsWith("https://"))) {
            call.reject("Only http/https links can be opened externally");
            return;
        }
        try {
            Intent view = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            view.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(view);
            call.resolve();
        } catch (Exception e) {
            call.reject("No browser found to open link");
        }
    }

    @PluginMethod
    public void ensureAlarmChannels(PluginCall call) {
        AlarmScheduler.ensureChannels(getContext());
        call.resolve();
    }

    @PluginMethod
    public void syncRingingAlarms(PluginCall call) {
        try {
            JSONArray alarms = call.getArray("alarms");
            AlarmScheduler.replaceAll(getContext(), alarms != null ? alarms : new JSONArray());
            JSObject ret = new JSObject();
            ret.put("count", AlarmStore.list(getContext()).length());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "Could not schedule alarms");
        }
    }

    @PluginMethod
    public void testRingingAlarm(PluginCall call) {
        int delaySec = call.getInt("delaySec", 5);
        long at = System.currentTimeMillis() + Math.max(2, delaySec) * 1000L;
        try {
            AlarmScheduler.ensureChannels(getContext());
            org.json.JSONObject obj = new org.json.JSONObject();
            obj.put("key", "test:alarm");
            obj.put("title", "TODO test alarm");
            obj.put("body", "Ringing alarm works like your built-in phone alarm.");
            obj.put("kind", "t");
            obj.put("itemId", "");
            obj.put("at", at);
            AlarmScheduler.schedule(getContext(), obj);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "Could not schedule test alarm");
        }
    }

    @PluginMethod
    public void stopRingingAlarm(PluginCall call) {
        AlarmReceiver.stopAlarm(getContext());
        call.resolve();
    }

    @PluginMethod
    public void takePendingAlarmActions(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("items", AlarmStore.takeActions(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void takePendingOpenNote(PluginCall call) {
        String id;
        synchronized (LOCK) {
            id = pendingNoteId;
            pendingNoteId = null;
        }
        JSObject ret = new JSObject();
        ret.put("noteId", id != null ? id : "");
        call.resolve(ret);
    }

    /* ---------------- Unified Permissions Hub ---------------- */

    private String mapPermState(PermissionState st) {
        if (st == PermissionState.GRANTED) return "granted";
        if (st == PermissionState.DENIED) return "denied";
        return "prompt";
    }

    private boolean isNotifGranted() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED
                && NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        }
        return NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
    }

    private String notifState() {
        if (isNotifGranted()) return "granted";
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return mapPermState(getPermissionState("notifications"));
        }
        return "denied";
    }

    private boolean isMicGranted() {
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO)
            == PackageManager.PERMISSION_GRANTED;
    }

    private String micState() {
        if (isMicGranted()) return "granted";
        return mapPermState(getPermissionState("mic"));
    }

    private String exactAlarmState() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return "granted";
        AlarmManager am = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
        return (am != null && am.canScheduleExactAlarms()) ? "granted" : "denied";
    }

    private String fullScreenIntentState() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return "granted";
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        return (nm != null && nm.canUseFullScreenIntent()) ? "granted" : "denied";
    }

    private boolean isBatteryOptimizationIgnored() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        return pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
    }

    private JSObject buildPermissionsSnapshot() {
        BiometricManager bm = BiometricManager.from(getContext());
        int strong = bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.BIOMETRIC_WEAK);
        int combined = bm.canAuthenticate(authFlags());
        boolean bioReady = strong == BiometricManager.BIOMETRIC_SUCCESS;
        boolean devReady = combined == BiometricManager.BIOMETRIC_SUCCESS;

        JSObject ret = new JSObject();
        ret.put("apiLevel", Build.VERSION.SDK_INT);
        ret.put("notifications", notifState());
        ret.put("mic", micState());
        ret.put("calendar", hasCalendarPermission() ? "granted" : mapPermState(getPermissionState("calendar")));
        ret.put("exactAlarm", exactAlarmState());
        ret.put("fullScreenIntent", fullScreenIntentState());
        ret.put("batteryIgnored", isBatteryOptimizationIgnored());
        ret.put("biometric", devReady ? "granted" : (strong != BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE ? "unavailable" : "none"));
        ret.put("biometricLabel", bioReady ? "Fingerprint / Face" : (devReady ? "Device lock" : "Not set up"));
        ret.put("modifyAudio", ContextCompat.checkSelfPermission(getContext(), Manifest.permission.MODIFY_AUDIO_SETTINGS) == PackageManager.PERMISSION_GRANTED ? "granted" : "denied");
        return ret;
    }

    @PluginMethod
    public void getAllPermissionsStatus(PluginCall call) {
        call.resolve(buildPermissionsSnapshot());
    }

    @PluginMethod
    public void requestPermissionByKey(PluginCall call) {
        String key = call.getString("key", "");
        if ("notifications".equals(key)) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || isNotifGranted()) {
                call.resolve(buildPermissionsSnapshot());
                return;
            }
            requestPermissionForAlias("notifications", call, "singlePermCallback");
            return;
        }
        if ("mic".equals(key)) {
            if (isMicGranted()) {
                call.resolve(buildPermissionsSnapshot());
                return;
            }
            requestPermissionForAlias("mic", call, "singlePermCallback");
            return;
        }
        if ("calendar".equals(key)) {
            if (hasCalendarPermission()) {
                call.resolve(buildPermissionsSnapshot());
                return;
            }
            requestPermissionForAlias("calendar", call, "singlePermCallback");
            return;
        }
        call.resolve(buildPermissionsSnapshot());
    }

    @PermissionCallback
    private void singlePermCallback(PluginCall call) {
        call.resolve(buildPermissionsSnapshot());
    }

    @PluginMethod
    public void requestAllRuntimePermissions(PluginCall call) {
        List<String> aliases = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !isNotifGranted()) {
            aliases.add("notifications");
        }
        if (!isMicGranted()) {
            aliases.add("mic");
        }
        if (!hasCalendarPermission()) {
            aliases.add("calendar");
        }
        if (aliases.isEmpty()) {
            call.resolve(buildPermissionsSnapshot());
            return;
        }
        requestPermissionForAliases(aliases.toArray(new String[0]), call, "allPermsCallback");
    }

    @PermissionCallback
    private void allPermsCallback(PluginCall call) {
        call.resolve(buildPermissionsSnapshot());
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                i.setData(Uri.parse("package:" + getContext().getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve();
                return;
            }
        } catch (Exception ignored) {}
        openAppSettingsInternal();
        call.resolve();
    }

    @PluginMethod
    public void openFullScreenIntentSettings(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                Intent i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT);
                i.setData(Uri.parse("package:" + getContext().getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve();
                return;
            }
        } catch (Exception ignored) {}
        openAppSettingsInternal();
        call.resolve();
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        openAppSettingsInternal();
        call.resolve();
    }

    private void openAppSettingsInternal() {
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            i.setData(Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception ignored) {}
    }

    /* ---------------- Native Voice Note Recording (AAC .m4a) ---------------- */

    @SuppressWarnings("deprecation")
    private MediaRecorder createRecorder() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return new MediaRecorder(getContext());
        }
        return new MediaRecorder();
    }

    private void releaseAudioRecorder(boolean deleteFile) {
        if (audioRecorder != null) {
            try { audioRecorder.stop(); } catch (Exception ignored) {}
            try { audioRecorder.reset(); } catch (Exception ignored) {}
            try { audioRecorder.release(); } catch (Exception ignored) {}
            audioRecorder = null;
        }
        if (deleteFile && audioFile != null) {
            try { if (audioFile.exists()) audioFile.delete(); } catch (Exception ignored) {}
            audioFile = null;
        }
        audioStartMs = 0L;
    }

    @PluginMethod
    public void startAudioRecording(PluginCall call) {
        if (!isMicGranted()) {
            requestPermissionForAlias("mic", call, "audioMicPermCallback");
            return;
        }
        beginAudioRecording(call);
    }

    @PermissionCallback
    private void audioMicPermCallback(PluginCall call) {
        if (!isMicGranted()) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("denied", true);
            ret.put("error", "Microphone permission is needed to record voice notes.");
            call.resolve(ret);
            return;
        }
        beginAudioRecording(call);
    }

    private void beginAudioRecording(PluginCall call) {
        try {
            releaseAudioRecorder(true);
            File dir = new File(getContext().getCacheDir(), "recordings");
            if (!dir.exists() && !dir.mkdirs()) {
                call.reject("Could not prepare recording folder");
                return;
            }
            String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(new Date());
            File out = new File(dir, "voice-note-" + stamp + ".m4a");
            MediaRecorder mr = createRecorder();
            mr.setAudioSource(MediaRecorder.AudioSource.MIC);
            mr.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            mr.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            mr.setAudioEncodingBitRate(32000);
            mr.setAudioSamplingRate(22050);
            mr.setAudioChannels(1);
            mr.setOutputFile(out.getAbsolutePath());
            mr.prepare();
            mr.start();
            audioRecorder = mr;
            audioFile = out;
            audioStartMs = System.currentTimeMillis();
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("startedAt", audioStartMs);
            call.resolve(ret);
        } catch (Exception e) {
            releaseAudioRecorder(true);
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", e.getMessage() != null ? e.getMessage() : "Could not start recording.");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void stopAudioRecording(PluginCall call) {
        if (audioRecorder == null || audioFile == null) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", "No active recording.");
            call.resolve(ret);
            return;
        }
        File target = audioFile;
        long durMs = Math.max(0L, System.currentTimeMillis() - audioStartMs);
        String name = target.getName();
        boolean stoppedOk = true;
        try {
            audioRecorder.stop();
        } catch (Exception e) {
            stoppedOk = false;
        }
        try { audioRecorder.reset(); } catch (Exception ignored) {}
        try { audioRecorder.release(); } catch (Exception ignored) {}
        audioRecorder = null;
        audioFile = null;
        audioStartMs = 0L;

        if (!stoppedOk || !target.exists() || target.length() == 0L) {
            try { if (target.exists()) target.delete(); } catch (Exception ignored) {}
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", "Recording was too short. Try again.");
            call.resolve(ret);
            return;
        }
        try {
            byte[] bytes;
            try (FileInputStream fis = new FileInputStream(target);
                 ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                byte[] buf = new byte[16384];
                int total = 0;
                int read;
                while ((read = fis.read(buf)) != -1) {
                    total += read;
                    if (total > MAX_SHARE_BYTES) {
                        throw new IllegalStateException("Recording is over 12 MB.");
                    }
                    bos.write(buf, 0, read);
                }
                bytes = bos.toByteArray();
            }
            try { target.delete(); } catch (Exception ignored) {}
            String b64 = Base64.encodeToString(bytes, Base64.NO_WRAP);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("name", name);
            ret.put("mime", "audio/mp4");
            ret.put("size", bytes.length);
            ret.put("durationMs", durMs);
            ret.put("dataUrl", "data:audio/mp4;base64," + b64);
            call.resolve(ret);
        } catch (Exception e) {
            try { if (target.exists()) target.delete(); } catch (Exception ignored) {}
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", e.getMessage() != null ? e.getMessage() : "Could not read recorded audio.");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void cancelAudioRecording(PluginCall call) {
        releaseAudioRecorder(true);
        call.resolve();
    }

    @PluginMethod
    public void setSystemBars(PluginCall call) {
        final boolean dark = call.getBoolean("dark", false);
        if (getActivity() == null) {
            call.resolve();
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                Window window = getActivity().getWindow();
                int bg = dark ? 0xFF141C17 : 0xFFF5F2DD;
                window.setStatusBarColor(bg);
                window.setNavigationBarColor(bg);
                View root = window.getDecorView().findViewById(android.R.id.content);
                if (root != null) root.setBackgroundColor(bg);
                WindowInsetsControllerCompat ctrl = new WindowInsetsControllerCompat(window, window.getDecorView());
                ctrl.setAppearanceLightStatusBars(!dark);
                ctrl.setAppearanceLightNavigationBars(!dark);
            } catch (Exception ignored) {
            }
            call.resolve();
        });
    }
}
