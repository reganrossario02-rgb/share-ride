# share-ride: end-to-end test of "post a ride" -> rider request -> accept -> pickup code -> start ride
# Tests against the LIVE site: https://project1-gilt-pi.vercel.app
# Runs the full flow once for 'car' and once for 'bike'
$ErrorActionPreference = 'Stop'
$base = 'https://project1-gilt-pi.vercel.app'

function Get-ErrorMessage($err) {
    if ($err.ErrorDetails.Message) {
        try { return ($err.ErrorDetails.Message | ConvertFrom-Json).error } catch { return $err.ErrorDetails.Message }
    }
    return $err.Exception.Message
}

function New-TestPhone { Get-Random -Minimum 6000000000 -Maximum 9999999999 }

function Test-VehicleFlow($vehicleType) {
    Write-Host ""
    Write-Host "######## Testing vehicle type: $vehicleType ########" -ForegroundColor Magenta

    $driverPhone = New-TestPhone
    $riderPhone  = New-TestPhone
    $from = "Test Pickup $(Get-Random -Maximum 9999)"
    $to   = "Test Drop $(Get-Random -Maximum 9999)"
    $ist = [System.TimeZoneInfo]::FindSystemTimeZoneById("India Standard Time")
    $rideTime = [System.TimeZoneInfo]::ConvertTime((Get-Date), $ist).AddMinutes(20).ToString("yyyy-MM-ddTHH\:mm")

    Write-Host "== Signing up driver ($driverPhone) ==" -ForegroundColor Cyan
    try {
        Invoke-RestMethod -Uri "$base/api/signup" -Method Post -ContentType 'application/json' `
            -Body (@{ name = 'Test Driver'; phone = $driverPhone; password = 'testpass123' } | ConvertTo-Json) `
            -SessionVariable driverSession | Out-Null
        Write-Host "  OK" -ForegroundColor Green
    } catch { Write-Host "FAILED: $(Get-ErrorMessage $_)" -ForegroundColor Red; throw }

    Write-Host "== Signing up rider ($riderPhone) ==" -ForegroundColor Cyan
    try {
        Invoke-RestMethod -Uri "$base/api/signup" -Method Post -ContentType 'application/json' `
            -Body (@{ name = 'Test Rider'; phone = $riderPhone; password = 'testpass123' } | ConvertTo-Json) `
            -SessionVariable riderSession | Out-Null
        Write-Host "  OK" -ForegroundColor Green
    } catch { Write-Host "FAILED: $(Get-ErrorMessage $_)" -ForegroundColor Red; throw }

    Write-Host "== Driver uploads documents (licence, RC, insurance) ==" -ForegroundColor Cyan
    try {
        $fakeImage = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
        foreach ($kind in @('licence', 'rc', 'insurance')) {
            Invoke-RestMethod -Uri "$base/api/documents" -Method Post -ContentType 'application/json' -WebSession $driverSession `
                -Body (@{ kind = $kind; image = $fakeImage } | ConvertTo-Json) | Out-Null
        }
        Write-Host "  OK" -ForegroundColor Green
    } catch { Write-Host "FAILED: $(Get-ErrorMessage $_)" -ForegroundColor Red; throw }

    Write-Host "== Driver adds a $vehicleType ==" -ForegroundColor Cyan
    try {
        Invoke-RestMethod -Uri "$base/api/profile" -Method Post -ContentType 'application/json' -WebSession $driverSession `
            -Body (@{ type = $vehicleType; model = 'Test Model'; color = 'White'; reg = 'TEST1234' } | ConvertTo-Json) | Out-Null
        Write-Host "  OK" -ForegroundColor Green
    } catch { Write-Host "FAILED: $(Get-ErrorMessage $_)" -ForegroundColor Red; throw }

    Write-Host "== Driver posts a $vehicleType ride: $from -> $to at $rideTime ==" -ForegroundColor Cyan
    try {
        Invoke-RestMethod -Uri "$base/api/rides" -Method Post -ContentType 'application/json' -WebSession $driverSession `
            -Body (@{ type = $vehicleType; from = $from; to = $to; time = $rideTime; seats = $(if ($vehicleType -eq 'bike') { 1 } else { 2 }); price = 150 } | ConvertTo-Json) | Out-Null
        Write-Host "  OK" -ForegroundColor Green
    } catch { Write-Host "FAILED: $(Get-ErrorMessage $_)" -ForegroundColor Red; throw }

    Write-Host "== Rider searches for the ride ==" -ForegroundColor Cyan
    $rideId = $null
    try {
        $results = Invoke-RestMethod -Uri "$base/api/rides?type=$vehicleType&from=$([uri]::EscapeDataString($from))&to=$([uri]::EscapeDataString($to))" -WebSession $riderSession
        if (-not $results -or $results.Count -lt 1) { throw "No rides found for $from -> $to" }
        $rideId = $results[0].id
        Write-Host "  OK - found ride id $rideId" -ForegroundColor Green
    } catch { Write-Host "FAILED: $(Get-ErrorMessage $_)" -ForegroundColor Red; throw }

    Write-Host "== Rider requests a seat ==" -ForegroundColor Cyan
    try {
        Invoke-RestMethod -Uri "$base/api/bookings" -Method Post -ContentType 'application/json' -WebSession $riderSession `
            -Body (@{ rideId = $rideId } | ConvertTo-Json) | Out-Null
        Write-Host "  OK" -ForegroundColor Green
    } catch { Write-Host "FAILED: $(Get-ErrorMessage $_)" -ForegroundColor Red; throw }

    Write-Host "== Driver finds and accepts the booking ==" -ForegroundColor Cyan
    $bookingId = $null
    try {
        $bookings = Invoke-RestMethod -Uri "$base/api/bookings" -WebSession $driverSession
        $b = $bookings | Where-Object { $_.status -eq 'waiting' -and $_.mine -eq $true } | Select-Object -First 1
        if (-not $b) { throw "No waiting booking found for this driver" }
        $bookingId = $b.id
        Invoke-RestMethod -Uri "$base/api/bookings/$bookingId/accept" -Method Post -WebSession $driverSession | Out-Null
        Write-Host "  OK - accepted booking id $bookingId" -ForegroundColor Green
    } catch { Write-Host "FAILED: $(Get-ErrorMessage $_)" -ForegroundColor Red; throw }

    Write-Host "== Rider opens the pickup code ==" -ForegroundColor Cyan
    $pickupCode = $null
    try {
        $r = Invoke-RestMethod -Uri "$base/api/bookings/$bookingId/pickup" -WebSession $riderSession
        if (-not $r.code) { throw "No pickup code returned" }
        $pickupCode = $r.code
        Write-Host "  OK - pickup code: $pickupCode" -ForegroundColor Green
    } catch { Write-Host "FAILED: $(Get-ErrorMessage $_)" -ForegroundColor Red; throw }

    Write-Host "== Driver enters a WRONG code (should be rejected) ==" -ForegroundColor Cyan
    try {
        Invoke-RestMethod -Uri "$base/api/bookings/$bookingId/start" -Method Post -ContentType 'application/json' -WebSession $driverSession `
            -Body (@{ code = '0000' } | ConvertTo-Json) | Out-Null
        throw "SECURITY BUG: the wrong code was accepted"
    } catch {
        $em = Get-ErrorMessage $_
        if ($em -like 'Wrong code*') {
            Write-Host "  OK - correctly rejected: $em" -ForegroundColor Green
        } else {
            Write-Host "FAILED: $em" -ForegroundColor Red
            throw
        }
    }

    Write-Host "== Driver enters the CORRECT code and starts the ride ==" -ForegroundColor Cyan
    try {
        $r = Invoke-RestMethod -Uri "$base/api/bookings/$bookingId/start" -Method Post -ContentType 'application/json' -WebSession $driverSession `
            -Body (@{ code = $pickupCode } | ConvertTo-Json)
        if (-not $r.ok) { throw "Ride did not start" }
        Write-Host "  OK - ride started" -ForegroundColor Green
    } catch { Write-Host "FAILED: $(Get-ErrorMessage $_)" -ForegroundColor Red; throw }

    Write-Host ""
    Write-Host "ALL STEPS PASSED for $vehicleType : post a ride, rider request, accept, pickup code, wrong-code rejection, and start-with-correct-code all work end to end." -ForegroundColor Green
    Write-Host "Test accounts created -> driver phone: $driverPhone, rider phone: $riderPhone (password: testpass123)"
}

Test-VehicleFlow -vehicleType 'car'
Test-VehicleFlow -vehicleType 'bike'
