package main

import (
	"bytes"
	"context"
	"database/sql"
	"errors"
	"fmt"
	client "github.com/machbase/neo-client/v2"
	"net"
	"net/url"
	"os"
	"os/signal"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	addr := url.URL{Scheme: "tcp",
		Host: net.JoinHostPort(os.Getenv("MACH_HOST"), os.Getenv("MACH_PORT")),
		User: url.UserPassword(os.Getenv("MACH_USER"), os.Getenv("MACHBASE_PASSWORD"))}
	db, err := sql.Open(client.DefaultDriverName, addr.String())
	if err != nil {
		return err
	}
	defer db.Close()
	conn, err := db.Conn(ctx)
	if err != nil {
		return err
	}
	defer conn.Close()
	sent, err := client.PutFile(ctx, conn, "sensor.csv", "@~/go.csv")
	if err != nil {
		return err
	}
	received, err := client.GetFile(ctx, conn, "@~/go.csv", "go-copy.csv")
	if err != nil {
		return err
	}
	src, err := os.ReadFile("sensor.csv")
	if err != nil {
		return err
	}
	dst, err := os.ReadFile("go-copy.csv")
	if err != nil {
		return err
	}
	if sent != received || !bytes.Equal(src, dst) {
		return errors.New("file mismatch")
	}
	data := []byte("abc\x00def")
	var out bytes.Buffer
	n, err := client.PutStream(ctx, conn, bytes.NewReader(data), "@~/go.bin")
	if err != nil {
		return err
	}
	m, err := client.GetStream(ctx, conn, "@~/go.bin", &out)
	if err != nil {
		return err
	}
	if n != int64(len(data)) || m != n || !bytes.Equal(data, out.Bytes()) {
		return errors.New("stream mismatch")
	}
	fmt.Println("OK", sent, n)
	return nil
}
