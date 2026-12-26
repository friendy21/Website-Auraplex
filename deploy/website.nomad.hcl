# CI (.github/workflows/deploy.yml) builds the image on the Nomad host with a
# per-commit tag and passes it in via `-var image=...`, so every push to main
# rolls out a new allocation. Manual runs without -var keep the old tag.
variable "image" {
  type    = string
  default = "auraplex.local/website:v1"
}

job "website" {
  datacenters = ["dmz"]
  type        = "service"
  priority    = 80

  group "web" {
    count = 1

    network {
      mode = "host"
    }

    restart {
      attempts = 5
      interval = "5m"
      delay    = "15s"
      mode     = "delay"
    }

    # Host networking pins port 3000, so old and new allocations can't run
    # side by side: the old one stops, the new one must pass the healthz
    # check, and a failed rollout reverts to the last healthy version.
    update {
      max_parallel      = 1
      health_check      = "checks"
      min_healthy_time  = "20s"
      healthy_deadline  = "4m"
      progress_deadline = "6m"
      auto_revert       = true
    }

    task "next" {
      driver = "docker"

      config {
        image        = var.image
        network_mode = "host"
      }

      env {
        NODE_ENV                     = "production"
        PORT                         = "3000"
        HOSTNAME                     = "0.0.0.0"
        NEXT_PUBLIC_SITE_URL         = "https://www.auraplex.info"
        NEXT_PUBLIC_CHAT_API_URL     = "https://chat-api.auraplex.info"
        NEXT_PUBLIC_PLAUSIBLE_DOMAIN = "auraplex.info"
        # Content admin (job "auraplex-cms", same host). If it isn't running,
        # the site serves its built-in content and retries every few minutes.
        CMS_URL = "http://127.0.0.1:3001"
      }

      # Runtime secrets from the Nomad variable at nomad/jobs/website, e.g.
      #   nomad var put nomad/jobs/website RESEND_API_KEY=re_... REVALIDATE_SECRET=...
      # Without the variable the site still runs; the forms report "send failed".
      # REVALIDATE_SECRET must match the one in nomad/jobs/auraplex-cms.
      # Changing the variable does NOT restart the site by itself (noop): a
      # restart of only this task would skip refresh-content below and leave
      # the prerendered built-in pages up. Apply a change with
      #   nomad alloc restart -all-tasks <alloc-id>
      # which re-runs refresh-content too.
      template {
        destination = "secrets/app.env"
        env         = true
        change_mode = "noop"
        data        = <<-EOT
          {{- if nomadVarExists "nomad/jobs/website" -}}
          {{- with nomadVar "nomad/jobs/website" -}}
          {{- range .Tuples }}
          {{ .K }}={{ .V | toJSON }}
          {{- end }}
          {{- end -}}
          {{- end }}
        EOT
      }

      resources {
        cpu    = 1000
        memory = 1024
      }
    }

    # Pages are prerendered at build time from the built-in content, and a
    # restarted container loses the refreshed copies. Once the site answers,
    # tell it to drop everything tagged "cms" so the next visit reads the
    # content admin. Never fails the rollout: if the admin isn't set up yet,
    # the site simply keeps its built-in content.
    # Runs once per allocation: Nomad does not re-run it when "next" alone
    # restarts (e.g. after a crash), only on a new allocation or
    # `nomad alloc restart -all-tasks`.
    task "refresh-content" {
      driver = "docker"

      lifecycle {
        hook    = "poststart"
        sidecar = false
      }

      config {
        image        = var.image
        network_mode = "host"
        command      = "node"
        args         = ["/local/refresh.mjs"]
      }

      template {
        destination = "secrets/refresh.env"
        env         = true
        data        = <<-EOT
          {{- if nomadVarExists "nomad/jobs/website" -}}
          {{- with nomadVar "nomad/jobs/website" -}}
          {{- if .REVALIDATE_SECRET }}
          REVALIDATE_SECRET={{ .REVALIDATE_SECRET | toJSON }}
          {{- end }}
          {{- end -}}
          {{- end }}
        EOT
      }

      template {
        destination = "local/refresh.mjs"
        data        = <<-EOT
          const secret = process.env.REVALIDATE_SECRET;
          if (!secret) { console.log('No REVALIDATE_SECRET; skipping.'); process.exit(0); }
          for (let i = 1; i <= 40; i++) {
            try {
              const res = await fetch('http://127.0.0.1:3000/api/revalidate', {
                method: 'POST',
                headers: { 'content-type': 'application/json', authorization: 'Bearer ' + secret },
                body: JSON.stringify({ tags: ['cms'] }),
              });
              console.log('attempt ' + i + ': HTTP ' + res.status);
              if (res.ok) process.exit(0);
            } catch (e) {
              console.log('attempt ' + i + ': ' + e.message);
            }
            await new Promise((r) => setTimeout(r, 3000));
          }
          process.exit(0);
        EOT
      }

      resources {
        cpu    = 100
        memory = 128
      }
    }

    service {
      name     = "auraplex-website"
      provider = "consul"
      port     = "3000"
      tags     = ["public", "next"]

      check {
        name     = "healthz"
        type     = "http"
        path     = "/en"
        port     = "3000"
        interval = "30s"
        timeout  = "5s"
      }
    }
  }
}
